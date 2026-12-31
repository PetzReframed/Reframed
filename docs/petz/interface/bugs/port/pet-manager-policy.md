# Direct pet changes ignored Pet Manager restrictions

Hiding or disabling Pet Manager kept its window closed, but a direct action
could still change pets when that action's individual control was allowed.

The [action handler](../../../../../web/petz/browser-cheat-options.js)
checks Pet Manager availability inside the same boundary as the individual
control. Breed and File Manager keep their own controls even though they
use the same pet service.
