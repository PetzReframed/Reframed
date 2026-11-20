import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
// Read-only evidence: tests/petz/test_native_lnz_section_ordering.py.
// Petz imports MSVCRT.dll, not a versioned/private CRT. The supplied media has
// no standalone MSVCRT.dll. These bodies are pinned to this machine's x86
// C:\Windows\SysWOW64\msvcrt.dll, 7.0.26100.9711, SHA256
// ee42755429a48f9101d014bfb0e6b9a8c639d28eebe954db928476d38271fc63.
// They do NOT establish which OS CRT a 2002 installation would have loaded.
//
// qsort RVA5da40..5de70: cutoff 8, median-of-three, byte swaps, max-selection
// shortsort, equal-pivot skipping, smaller partition first (right on a tie).
// bsearch RVA5d4a0..5d55c: lower midpoint for even counts; return first equality
// encountered, NOT the first equal record.
//
// Each Array element is a fixed native address, not a movable payload object.
// Shared-heap rows swap all20 bytes, including padding and pointer tokens.
// Legacy plain records move the five modeled fields. Other accessors/Proxies,
// invalid pointers, relocation/replacement of slots during callbacks, native
// SEH/errno/invalid-parameter handlers and concurrent byte observers are not.
// Comparators may synchronously mutate records or reenter these functions.
const fields = ["field0", "field4", "field8", "fieldc", "field10"];
const fail = message => { throw new Error(`Native LnZ section ordering requires ${message}.`); };

function argumentsFor(backing, count, width, compare) {
  if (!Number.isInteger(count) || count < 0 || count > 0xffffffff) fail("unsigned DWORD count");
  if (width !== 0x14) fail("0x14 record width");
  if (typeof compare !== "function") fail("synchronous comparator");
  if (count !== 0 && (!Array.isArray(backing) || backing.length < count)) fail("allocated section slots");
}

function comparison(compare, left, right) {
  const value = compare(left, right);
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) {
    fail("synchronous signed DWORD comparator result");
  }
  return value;
}

function swap(backing, left, right) {
  if (left === right) return;
  const a = backing[left], b = backing[right];
  const memory = nativeRuntimeMemoryFor(backing);
  if (memory) {
    const leftBytes = memory.bytes(a), rightBytes = memory.bytes(b);
    for (let index = 0; index < 0x14; index++) {
      const value = leftBytes[index]; leftBytes[index] = rightBytes[index]; rightBytes[index] = value;
    }
    return;
  }
  for (const field of fields) {
    const rightValue = b[field], leftValue = a[field];
    a[field] = rightValue;
    b[field] = leftValue;
  }
}

export function sortNativeLnzSections(backing, count, width, compareEntries) {
  argumentsFor(backing, count, width, compareEntries);
  if (count < 2) return;
  return sortRows(count, (a,b)=>comparison(compareEntries,backing[a],backing[b]), (a,b)=>swap(backing,a,b));
}

// Same CRT control flow for arbitrary fixed-width shared byte records. Row
// addresses remain stable while every byte (including padding/tokens) moves.
export function sortNativeByteRows(raw, count, width, compareEntries, project = bytes => bytes) {
  if (!Number.isInteger(count) || count < 0 || count > 0xffffffff) fail('unsigned DWORD count');
  if (!Number.isInteger(width) || width <= 0 || width > 0xffffffff) fail('positive DWORD row width');
  if (typeof compareEntries !== 'function' || typeof project !== 'function') fail('row projection and comparator');
  if (count === 0) return;
  const memory = nativeRuntimeMemoryFor(raw);
  if (!memory) fail('shared byte-row allocation');
  const bytes = memory.bytes(raw, 0, count * width);
  const rows = Array.from({length:count},(_,i)=>project(bytes.subarray(i*width,(i+1)*width),i));
  const exchange=(a,b)=>{if(a===b)return;for(let j=0;j<width;j++){const left=a*width+j,right=b*width+j,value=bytes[left];bytes[left]=bytes[right];bytes[right]=value;}};
  return sortRows(count,(a,b)=>comparison(compareEntries,rows[a],rows[b]),exchange);
}

function sortRows(count, compare, exchange) {
  if (count < 2) return;
  const pending = [];
  let lo = 0, hi = count - 1;
  for (;;) {
    const size = hi - lo + 1;
    if (size <= 8) {
      while (hi > lo) {
        let max = lo;
        for (let p = lo + 1; p <= hi; p++) {
          if (compare(p, max) > 0) max = p;
        }
        exchange(max, hi);
        hi--;
      }
    } else {
      let mid = lo + Math.floor(size / 2);
      if (compare(lo, mid) > 0) exchange(lo, mid);
      if (compare(lo, hi) > 0) exchange(lo, hi);
      if (compare(mid, hi) > 0) exchange(mid, hi);
      let loguy = lo, higuy = hi, previousHigh;
      for (;;) {
        if (mid > loguy) {
          do { loguy++; } while (loguy < mid && compare(loguy, mid) <= 0);
        }
        if (mid <= loguy) {
          do { loguy++; } while (loguy <= hi && compare(loguy, mid) <= 0);
        }
        do {
          previousHigh = higuy;
          higuy--;
        } while (higuy > mid && compare(higuy, mid) > 0);
        if (higuy < loguy) break;
        exchange(loguy, higuy);
        if (mid === higuy) mid = loguy;
      }
      // The assembly resumes from the pre-decrement high pointer, not higuy.
      higuy = previousHigh;
      if (mid < higuy) {
        do { higuy--; } while (higuy > mid && compare(higuy, mid) === 0);
      }
      if (mid >= higuy) {
        do { higuy--; } while (higuy > lo && compare(higuy, mid) === 0);
      }
      if (higuy - lo >= hi - loguy) {
        if (lo < higuy) pending.push([lo, higuy]);
        if (loguy < hi) { lo = loguy; continue; }
      } else {
        if (loguy < hi) pending.push([loguy, hi]);
        if (lo < higuy) { hi = higuy; continue; }
      }
    }
    if (pending.length === 0) return;
    [lo, hi] = pending.pop();
  }
}

export function searchNativeLnzSections(name, backing, count, width, compareKey) {
  argumentsFor(backing, count, width, compareKey);
  let lo = 0, hi = count - 1;
  while (lo <= hi) {
    const half = Math.floor(count / 2);
    if (half === 0) {
      if (count === 0) return null;
      const found = backing[lo];
      return comparison(compareKey, name, found) === 0 ? found : null;
    }
    const leftCount = count % 2 ? half : half - 1;
    const mid = lo + leftCount, found = backing[mid];
    const result = comparison(compareKey, name, found);
    if (result === 0) return found;
    if (result < 0) {
      hi = mid - 1;
      count = leftCount;
    } else {
      lo = mid + 1;
      count = half;
    }
  }
  return null;
}
