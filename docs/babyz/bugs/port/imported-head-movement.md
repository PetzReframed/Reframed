# Imported babies turned past their saved limits

Give a baby tighter head limits in both saved appearance records and import the file. A look to one side could turn the baby's head as far as the stock appearance allowed. The private room prepared from that file already respected its limits.

The [house](../../../../web/babyz/live-models.mjs) now passes the saved limits to [the look controller](../../../../web/babyz/look.mjs). Each axis takes a single pair of whole numbers between −128 and 128, including zero within the interval. The units are 256ths of a turn. A repeated or unreadable section keeps that axis at its original range. The head keeps its own neck and set of moving balls. A model without a head gains none.

The [generated test](../../../../tests/babyz/house-appearance.test.mjs) turns and nods in both directions and checks the endpoints. The [stock comparison](../../../../tests/babyz/test_installed_adoption.py) compares the house and private model readers on the same edited limits. Neither runs the original game.
