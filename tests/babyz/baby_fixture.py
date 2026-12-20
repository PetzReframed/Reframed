"""A generated name per role so independently prepared pages can share the same test baby."""
from functools import cache
from secrets import token_hex


@cache
def baby_name(role):
    return f"{role.capitalize()}-{token_hex(4)}"
