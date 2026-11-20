import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
//4b9780: counterpart of4b9970 with4b9cb0/4b9d00 and table5b6400.
export function createNativePetCandidateQuery(world){return {query:createNativeSocialCandidateQuery(world).petCandidates};}
