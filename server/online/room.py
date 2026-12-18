"""One shared Family Room. Only the server resolves motion, hits and ownership."""

from dataclasses import dataclass
from math import hypot
import secrets


COLORS = ('#ff776c', '#58c6ff', '#ffcf46', '#84db67', '#ce98ff', '#ff88bc', '#49ddcb', '#ff9942')
TIMEOUT = 30
HZ = 20


class RoomError(ValueError):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def clamp(value, low, high):
    return min(high, max(low, value))


@dataclass
class Pet:
    name: str
    avatar: str
    x: int
    y: int
    pose: int = 0
    flip: bool = False
    heart: int = 0
    wait: int = 0
    target: tuple = ()
    greet_after: int = 0


@dataclass
class Ball:
    kind: str
    x: float
    y: float
    radius: int
    floor: int
    vx: float = 0
    vy: float = 0
    angle: float = 0
    held: bool = False


@dataclass
class Seat:
    id: str
    slot: int
    name: str
    seen: float
    x: int
    y: int
    pet: Pet | None = None
    held: Ball | Pet | None = None
    stroke: int = 0
    moved: float = 0


class Room:
    def __init__(self):
        self.seats = {}
        self.balls = self._new_balls()
        self.tick = 0

    @staticmethod
    def _new_balls():
        return [Ball('ball', 365, 605, 17, 605), Ball('beach', 682, 538, 32, 538)]

    def join(self, player, now):
        if player.key in self.seats:
            seat = self.seats[player.key]
            self._release(seat)
            seat.seen = now
            return
        used = {seat.slot for seat in self.seats.values()}
        slot = next((i for i in range(len(COLORS)) if i not in used), None)
        if slot is None:
            raise RoomError(409, 'All eight seats are taken. Try joining again in a moment.')
        self.seats[player.key] = Seat(secrets.token_hex(8), slot, player.name, now, 112 + slot * 114, 270)

    def seat(self, key):
        if key not in self.seats:
            raise RoomError(409, 'Join the Family Room to play.')
        return self.seats[key]

    def leave(self, key):
        seat = self.seats.pop(key, None)
        if seat:
            self._release(seat)
        if seat and not self.seats:
            self.balls = self._new_balls()
            self.tick = 0

    def put_away(self, key):
        seat = self.seats.get(key)
        if seat and seat.pet:
            if seat.held is seat.pet:
                self._release(seat)
            seat.pet = None

    def bring(self, key, name, avatar):
        seat = self.seat(key)
        if seat.pet and seat.pet.avatar == avatar:
            return
        self.put_away(key)
        seat.pet = Pet(name, avatar, 180 + 220 * (seat.slot % 4), 465 + 186 * (seat.slot // 4),
                       flip=seat.slot % 4 >= 2, wait=HZ)

    @staticmethod
    def _release(seat):
        if isinstance(seat.held, Ball):
            ball = seat.held
            ball.held = False
            ball.floor = clamp(ball.y, 405, 756 - ball.radius)
        elif seat.held:
            pet = seat.held
            pet.y = clamp(pet.y, 400, 727)
            pet.pose, pet.wait = 0, HZ
        seat.held = None

    def _press(self, seat, lift):
        x, y = seat.x, seat.y
        if not lift:
            for ball in self.balls:
                if not ball.held and hypot(x - ball.x, y - ball.y) <= ball.radius + 9:
                    seat.held = ball
                    ball.held, ball.vx, ball.vy = True, 0, 0
                    return
        # Hit-test the pet closest to the foreground. A lift can only
        # select the caller's pet, even when two pet sprites overlap.
        pets = [s.pet for s in self.seats.values() if s.pet and s.held is not s.pet]
        for pet in sorted(pets, key=lambda p: -p.y):
            if abs(x - pet.x) > 67 or not pet.y - 134 <= y <= pet.y + 6:
                continue
            if lift:
                if seat.pet is not pet:
                    continue
                seat.held, pet.pose, pet.heart = pet, 3, 0
            else:
                pet.pose, pet.heart, pet.wait = 2, HZ, HZ
                seat.stroke = 9
            return

    def input(self, key, event, now):
        seat = self.seat(key)
        action = event.get('action')
        if action == 'watch':
            seat.seen = now
            return
        x, y = event.get('x'), event.get('y')
        if (action not in ('move', 'press', 'lift', 'release') or type(x) is not int
                or type(y) is not int or not 0 <= x <= 1024 or not 0 <= y <= 768):
            raise RoomError(400, 'Invalid hand movement.')
        elapsed = now - seat.moved
        dx, dy = x - seat.x, y - seat.y
        if dx or dy:
            seat.moved = now
        seat.x, seat.y, seat.seen = x, y, now
        if action in ('lift', 'press') and not seat.held:
            seat.moved = now
            self._press(seat, action == 'lift')
            return
        if isinstance(seat.held, Ball):
            ball = seat.held
            ball.x = clamp(x, ball.radius, 1024 - ball.radius)
            ball.y = clamp(y, ball.radius, 756 - ball.radius)
            if dx or dy or elapsed > .16:
                frames = max(1, elapsed * HZ)
                ball.vx = clamp(dx / frames, -32, 32)
                ball.vy = clamp(dy / frames, -24, 24)
                ball.angle += dx / ball.radius
        elif seat.held:
            seat.held.x = clamp(x, 90, 934)
            seat.held.y = clamp(y + 86, 176, 727)
        if action == 'release':
            self._release(seat)

    @staticmethod
    def _bounce(ball):
        if ball.held:
            return
        ball.x += ball.vx
        ball.angle += ball.vx / ball.radius
        if not ball.radius <= ball.x <= 1024 - ball.radius:
            ball.x = clamp(ball.x, ball.radius, 1024 - ball.radius)
            ball.vx *= -.8
        ball.vy += 1.15
        ball.y += ball.vy
        if ball.y < ball.radius:
            ball.y, ball.vy = ball.radius, abs(ball.vy)
        if ball.y >= ball.floor:
            ball.y = ball.floor
            ball.vy = -ball.vy * .6 if ball.vy > 3 else 0
            ball.vx = ball.vx * .92 if abs(ball.vx) > .25 else 0

    def _play(self, seat):
        pet = seat.pet
        if pet is None or pet is seat.held:
            return
        if pet.wait:
            pet.wait -= 1
            pet.heart = max(0, pet.heart - 1)
            if not pet.wait:
                pet.pose = 0
            return
        # Moving toys attract nearby pets. They chase the landing point
        # until the ball is close enough to bat back into the room.
        for ball in self.balls:
            if ball.held or abs(ball.vx) + abs(ball.vy) < .5:
                continue
            if hypot(ball.x - pet.x, ball.floor - pet.y) > 340:
                continue
            pet.target = (ball.x, ball.floor + 8)
            if hypot(ball.x - pet.x, ball.y - pet.y + 28) < 72:
                ball.vx, ball.vy = (14 if ball.x > pet.x else -14), -10
                pet.wait, pet.pose, pet.target = 18, 2, ()
            break
        if pet.wait:
            return
        for other in self.seats.values():
            peer = other.pet
            if (not peer or peer is pet or peer is other.held or peer.wait
                    or max(pet.greet_after, peer.greet_after) > self.tick):
                continue
            if abs(pet.x - peer.x) < 111 and abs(pet.y - peer.y) < 54:
                pet.flip, peer.flip = pet.x > peer.x, pet.x <= peer.x
                for friend in (pet, peer):
                    friend.heart, friend.wait, friend.pose = 24, 28, 2
                    friend.target = ()
                    friend.greet_after = self.tick + 6 * HZ
                return
        if not pet.target:
            pet.target = (100 + secrets.randbelow(825), 410 + secrets.randbelow(301))
        tx, ty = pet.target
        dx, dy = clamp(tx, 90, 934) - pet.x, clamp(ty, 400, 727) - pet.y
        distance = hypot(dx, dy)
        if distance < 6:
            pet.wait, pet.pose, pet.target = 24 + secrets.randbelow(60), 0, ()
        else:
            pet.x += round(dx * 5 / distance)
            pet.y += round(dy * 5 / distance)
            pet.flip, pet.pose = dx < 0, 1

    def step(self, now):
        for key, seat in list(self.seats.items()):
            if now - seat.seen >= TIMEOUT:
                self.leave(key)
        if not self.seats:
            return
        self.tick += 1
        for ball in self.balls:
            self._bounce(ball)
        for seat in self.seats.values():
            seat.stroke = max(0, seat.stroke - 1)
            self._play(seat)

    def snapshot(self, key):
        players = []
        for seat in self.seats.values():
            pet = seat.pet
            players.append(dict(id=seat.id, name=seat.name, color=COLORS[seat.slot], x=seat.x, y=seat.y,
                                action='hold' if seat.held else 'pet' if seat.stroke else 'point',
                                pet=pet and dict(name=pet.name, avatar=pet.avatar, pose=pet.pose,
                                                 x=pet.x, y=pet.y, flip=pet.flip, heart=pet.heart)))
        toys = [dict(kind=b.kind, x=round(b.x), y=round(b.y), angle=round(b.angle, 2)) for b in self.balls]
        return dict(you=self.seat(key).id, tick=self.tick, players=players, toys=toys)
