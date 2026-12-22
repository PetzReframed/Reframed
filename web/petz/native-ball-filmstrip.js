// Ball 492e80 reads direction and speed again after each filmstrip callback.
export function selectNativeBallStrip(axis, direction, speed, select) {
  // x87 C0 includes unordered comparisons. Preserve that branch behavior.
  if(!(axis(0.5)>=direction()))select(speed()>5?'UsedB':'UsedA');
  if(axis(0.5)>=direction()&&direction()>0)select(speed()>5?'UsedD':'UsedC');
  if(!(direction()>0)&&!(axis(-0.5)>=direction()))select(speed()>5?'UsedF':'UsedE');
  if(axis(-0.5)>=direction())select(speed()>5?'UsedH':'UsedG');
}
