import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
// Host::GetChildren4c11d0..4c13cd is the member counterpart of4b9970.
// Both use4c0c90 followed by owning SpriteReference conversion. This entry
// retains its additional captured Host pointer and36-byte automatic frame.
export function createNativeHostChildrenQuery(world){
 const query=createNativeSocialCandidateQuery(world).hostChildren;
 return {query};
}
