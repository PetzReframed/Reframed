import itertools,unittest
from tests.petz.native_prairie_dog_player import choose_move,normal_computer_move,placed,winner
class PlayerTests(unittest.TestCase):
 def test_all_unfinished_boards_choose_only_empty_cells_and_take_immediate_win(self):
  for board in itertools.product(range(3),repeat=9):
   if 2 not in board or winner(board) is not None:continue
   selected=choose_move(board);self.assertEqual(board[selected],2)
   if any(v==2 and winner(placed(board,i,1))==1 for i,v in enumerate(board)):
    self.assertEqual(winner(placed(board,selected,1)),1)
 def test_real_rules_opponent_can_be_beaten_without_changing_choices(self):
  results=[]
  for first in (0,1):
   board=(2,)*9;turn=first
   while 2 in board and winner(board) is None:
    index=choose_move(board) if turn else normal_computer_move(board)
    board=placed(board,index,turn);turn=1-turn
   results.append(winner(board))
  self.assertIn(1,results)
  # Maximizing win probability may risk a loss; no outcome is forced.
if __name__=='__main__':unittest.main()

