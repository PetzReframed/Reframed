// Same strict four-edge intersection as native RunAndSlide's Case test.
// Readiness conservatively requires clearance; native +350 and collisions
// during subsequent gameplay remain entirely native.
export const caseClear=(pet,box)=>!(box.left<pet.right&&box.top<pet.bottom&&box.right>pet.left&&box.bottom>pet.top);
