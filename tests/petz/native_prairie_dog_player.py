"""Input-only player strategy against the recovered game's public board rules.

This models possible opponent choices locally; it never reads or changes native
RNG state. The browser runner still performs every move by real pet dragging.
"""
from functools import lru_cache
LINES=((0,1,2),(3,4,5),(6,7,8),(0,3,6),(1,4,7),(2,5,8),(0,4,8),(2,4,6))

def winner(board):
 for a,b,c in LINES:
  if board[a]!=2 and board[a]==board[b]==board[c]:return board[a]
 return None

def placed(board,index,side):
 result=list(board);result[index]=side;return tuple(result)

def normal_computer_move(board):
 empty=[i for i,v in enumerate(board) if v==2]
 for side in (0,1):
  for i in empty:
   if winner(placed(board,i,side))==side:return i
 return max(empty,key=lambda i:5 if i==4 else 2 if i in (0,2,6,8) else 1)

@lru_cache(None)
def value(board,turn):
 result=winner(board)
 if result is not None:return (1.0,0.0) if result==1 else (0.0,-1.0)
 empty=[i for i,v in enumerate(board) if v==2]
 if not empty:return (0.0,0.0)
 if turn==1:return max(value(placed(board,i,1),0) for i in empty)
 ordinary=value(placed(board,normal_computer_move(board),0),1)
 first=value(placed(board,empty[0],0),1)
 # Native 6-of-100 first-empty branch; used only as a strategy estimate.
 return tuple(.94*a+.06*b for a,b in zip(ordinary,first))

def choose_move(board):
 board=tuple(board)
 if len(board)!=9 or any(v not in (0,1,2) for v in board) or winner(board) is not None:raise ValueError('Expected an unfinished native board')
 empty=[i for i,v in enumerate(board) if v==2]
 if not empty:raise ValueError('Board is full')
 # Immediate wins take precedence over equal eventual-win probabilities.
 for i in empty:
  if winner(placed(board,i,1))==1:return i
 return max(empty,key=lambda i:value(placed(board,i,1),0))
