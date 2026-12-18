"""The shared Family Room, driven by hand events and explicit simulation ticks."""

import unittest

from server.online.auth import Player
from server.online.room import HZ, TIMEOUT, Room, RoomError
from tests.petz.built_pets import names


class RoomTests(unittest.TestCase):
    def setUp(self):
        self.room = Room()
        self.players = [Player(f'account-{i}', 'Guest', 0) for i in range(9)]
        for player in self.players[:2]:
            self.room.join(player, 0)
        self.first, self.second = (player.key for player in self.players[:2])

    def bring(self, key):
        role = 'adopted' if key == self.first else 'secondAdopted'
        self.room.bring(key, names()[role], role)
        return self.room.seat(key).pet

    def hand(self, key, action, x, y, now=0):
        self.room.input(key, {'action': action, 'x': x, 'y': y}, now)

    def test_eight_distinct_seats_even_with_matching_display_names(self):
        for player in self.players[2:8]:
            self.room.join(player, 0)
        view = self.room.snapshot(self.first)
        self.assertEqual(len(view['players']), 8)
        for field in ('id', 'color'):
            self.assertEqual(len({p[field] for p in view['players']}), 8)
        self.room.join(self.players[0], 1)
        self.assertEqual(self.room.snapshot(self.first), view)
        with self.assertRaises(RoomError) as full:
            self.room.join(self.players[8], 1)
        self.assertEqual(full.exception.status, 409)
        self.room.leave(self.first)
        self.room.join(self.players[8], 2)
        replacement = self.room.snapshot(self.players[8].key)
        self.assertEqual(len(replacement['players']), 8)
        self.assertNotIn(view['you'], {p['id'] for p in replacement['players']})

    def test_ball_has_one_holder_and_becomes_available_when_the_holder_expires(self):
        ball = self.room.balls[1]
        self.hand(self.first, 'press', ball.x, ball.y)
        self.hand(self.second, 'press', ball.x, ball.y, 1)
        self.assertIs(self.room.seat(self.first).held, ball)
        self.assertIsNone(self.room.seat(self.second).held)
        self.room.step(TIMEOUT)
        self.assertNotIn(self.first, self.room.seats)
        self.assertFalse(ball.held)
        self.hand(self.second, 'press', round(ball.x), round(ball.y), TIMEOUT)
        self.assertIs(self.room.seat(self.second).held, ball)

    def test_quick_release_throws_a_ball_with_limited_speed_and_bounces_off_the_wall(self):
        ball = self.room.balls[0]
        self.hand(self.first, 'press', ball.x, ball.y)
        self.hand(self.first, 'move', 1024, 200, 1 / HZ)
        self.assertEqual(ball.x, 1024 - ball.radius)
        self.hand(self.first, 'release', 1024, 200, 2 / HZ)
        self.assertEqual((ball.held, ball.vx, ball.vy), (False, 32, -24))
        self.room.step(3 / HZ)
        self.assertLess(ball.vx, 0)
        self.assertLess(ball.y, 200)
        self.assertNotEqual(ball.angle, 0)
        for tick in range(4, 5 * HZ):
            self.room.step(tick / HZ)
            self.assertTrue(ball.radius <= ball.x <= 1024 - ball.radius)
            self.assertTrue(ball.radius <= ball.y <= ball.floor)

    def test_throw_starts_at_grab_and_rejoining_finishes_a_lost_drag(self):
        ball = self.room.balls[1]
        self.hand(self.first, 'move', ball.x, ball.y, 0)
        self.hand(self.first, 'press', ball.x, ball.y, 10)
        self.hand(self.first, 'release', ball.x + 32, ball.y, 10.05)
        self.assertGreater(ball.vx, 30)
        self.hand(self.first, 'press', ball.x, ball.y, 11)
        self.assertTrue(ball.held)
        self.room.join(self.players[0], 12)
        self.assertFalse(ball.held)
        self.assertIsNone(self.room.seat(self.first).held)

    def test_anyone_can_pet_another_players_pet_and_both_see_the_heart(self):
        pet = self.bring(self.first)
        self.hand(self.second, 'press', pet.x, pet.y - 60)
        for key in (self.first, self.second):
            host, visitor = self.room.snapshot(key)['players']
            self.assertEqual(visitor['action'], 'pet')
            self.assertEqual(host['pet']['pose'], 2)
            self.assertGreater(host['pet']['heart'], 0)
        for tick in range(HZ):
            self.room.step((tick + 1) / HZ)
        self.assertEqual((pet.heart, pet.pose), (0, 0))
        self.assertEqual(self.room.snapshot(self.second)['players'][1]['action'], 'point')

    def test_lift_selects_only_the_callers_pet_even_behind_another_pet(self):
        front = self.bring(self.second)
        self.hand(self.first, 'lift', front.x, front.y - 50)
        self.assertIsNone(self.room.seat(self.first).held)
        back = self.bring(self.first)
        back.x, back.y = front.x, front.y - 10
        self.hand(self.first, 'lift', front.x, front.y - 50)
        self.assertIs(self.room.seat(self.first).held, back)
        self.hand(self.first, 'move', 0, 0)
        self.assertEqual((back.x, back.y, back.pose), (90, 176, 3))
        self.hand(self.first, 'release', 1024, 0)
        self.assertEqual((back.x, back.y, back.pose), (934, 400, 0))
        self.assertIsNone(self.room.seat(self.first).held)

    def test_nearby_pets_greet_then_walk_apart_without_repeating_the_greeting(self):
        left, right = self.bring(self.first), self.bring(self.second)
        right.x = left.x + 30
        left.wait = right.wait = 0
        self.room.step(0)
        self.assertEqual((left.flip, right.flip), (False, True))
        for pet in (left, right):
            self.assertEqual(pet.pose, 2)
            self.assertGreater(pet.heart, 0)
        left.target, right.target = (100, left.y), (924, right.y)
        for tick in range(max(left.wait, right.wait) + 10):
            self.room.step((tick + 1) / HZ)
        self.assertGreater(right.x - left.x, 110)
        self.assertEqual((left.heart, right.heart), (0, 0))

    def test_moving_ball_redirects_a_walking_pet_then_gets_batted_away(self):
        pet = self.bring(self.first)
        pet.wait, pet.target = 0, (100, pet.y)
        ball = self.room.balls[0]
        ball.vx = -1
        start = pet.x
        self.room.step(0)
        self.assertGreater(pet.x, start)
        self.assertEqual(pet.target[0], ball.x)
        pet.x, pet.y = round(ball.x) - 44, ball.floor
        self.room.step(1 / HZ)
        self.assertGreater(ball.vx, 0)
        self.assertLess(ball.vy, 0)
        self.assertEqual((pet.pose, pet.target), (2, ()))

    def test_idle_tabs_renew_only_the_seat_without_pulling_the_hand_away(self):
        pet = self.bring(self.first)
        self.hand(self.first, 'lift', pet.x, pet.y - 32)
        self.hand(self.first, 'move', 270, 272)
        held = self.room.snapshot(self.first)
        self.room.input(self.first, {'action': 'watch'}, TIMEOUT - 1)
        self.assertEqual(self.room.snapshot(self.first), held)
        self.room.step(TIMEOUT)
        self.assertIs(self.room.seat(self.first).held, pet)

    def test_invalid_inputs_neither_move_the_hand_nor_refresh_the_seat(self):
        original = self.room.snapshot(self.first)
        for action, x, y in [('move', -1, 0), ('press', 1025, 0), ('lift', 1, -1), ('move', 0, 769),
                             ('release', True, 1), ('move', 1, 1.5), ('throw', 0, 0)]:
            with self.subTest(action=action, x=x, y=y), self.assertRaises(RoomError) as bad:
                self.hand(self.first, action, x, y, 1)
            self.assertEqual(bad.exception.status, 400)
        self.assertEqual(self.room.snapshot(self.first), original)
        self.assertEqual(self.room.seat(self.first).seen, 0)
