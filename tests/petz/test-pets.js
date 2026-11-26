// The test pets, by role: the one place that gives them their names. A test refers to its pets by role
// (TEST_PETS.maleCat, ADOPTION_NAMES.adopted) and takes every name, file name and path from the pet it built or from
// its role here, never typing a name again (AGENTS.md, "Game and test conventions").
// tests/petz/test-pet-names.test.mjs fails when any other file under tests/ holds one of these names, or a build spec
// with a name of its own.
//
// The names are made-up words, neither English nor a role word, so a search tells a name from text ("the sire" in a
// comment). Each is at most six ASCII letters, so the name with the game's collision number (a runaway's file) is
// still its own 8.3 file name and the upper-case short name is the name in capitals. They sort in the order male
// dog, boar, buck, female cat, doe, female dog, second female cat, male cat, sow: a folder of pet files loads in name
// order, and the checks that import several pets from one folder are written for this order.
//
// A spec is buildNativePet's (tests/petz/native-built-pet-fixture.js): {name, species, breed, sex, age, lnzSeed,
// pigsBunnies, ...}; without age, a pet keeps the 12 Adopt Now gives. Python checks ask
// tests/petz/build-test-pets.mjs for pets by role (tests/petz/built_pets.py). A check that names a pet in the game
// (an adoption through the game's own Adoption Center, a litter, a rename) types a name of ADOPTION_NAMES below; a
// test that writes a pet file of an older game itself writes a name of LEGACY_NAMES into it.
const pet=spec=>Object.freeze(spec);
export const TEST_PETS=Object.freeze({
 maleCat:pet({name:'Silvek',species:'cat',breed:'B+W Shorthair',sex:'male',age:33}),
 // With maleCat, the breeding pair.
 femaleCat:pet({name:'Davira',species:'cat',breed:'Siamese',sex:'female',age:45}),
 secondFemaleCat:pet({name:'Quilda',species:'cat',breed:'Calico',sex:'female',age:51}),
 maleDog:pet({name:'Azmerk',species:'dog',breed:'Scottie',sex:'male',age:51}),
 // With maleDog, the dog pair.
 femaleDog:pet({name:'Lizvra',species:'dog',breed:'Scottie',sex:'female',age:51}),
 // The pig pair and the bunny pair, adult, each with a fixed look (the LnZ seed of the adult look).
 sow:pet({name:'Suvora',species:'dog',breed:'Pig',sex:'female',age:60,lnzSeed:18,pigsBunnies:true}),
 boar:pet({name:'Brukko',species:'dog',breed:'Pig',sex:'male',age:60,lnzSeed:68,pigsBunnies:true}),
 doe:pet({name:'Dowsel',species:'cat',breed:'Bunny',sex:'female',age:60,lnzSeed:18,pigsBunnies:true}),
 buck:pet({name:'Bunzel',species:'cat',breed:'Bunny',sex:'male',age:60,lnzSeed:68,pigsBunnies:true}),
 // Cats beside the breeding pair: an older male Shorthair, a younger male Siamese, a male Siamese of the female
 // cat's age and a female Shorthair of the male cat's age.
 olderMaleCat:pet({name:'Elvrik',species:'cat',breed:'B+W Shorthair',sex:'male',age:40}),
 youngMaleCat:pet({name:'Yavrel',species:'cat',breed:'Siamese',sex:'male',age:12}),
 secondMaleCat:pet({name:'Salvik',species:'cat',breed:'Siamese',sex:'male',age:45}),
 femaleShorthair:pet({name:'Lofrin',species:'cat',breed:'B+W Shorthair',sex:'female',age:33}),
 // The cats of the mouse tests: a lively one that hunts and a lazy one that does not.
 hunterCat:pet({name:'Morvik',species:'cat',breed:'Maine Coon',sex:'male'}),
 lazyCat:pet({name:'Dolvra',species:'cat',breed:'Persian',sex:'female'}),
 // One pet of each kind as Adopt Now leaves it (age 12, the adoption's own look).
 newCalico:pet({name:'Cavrel',species:'cat',breed:'Calico',sex:'female'}),
 newScottie:pet({name:'Skavro',species:'dog',breed:'Scottie',sex:'male'}),
 newPig:pet({name:'Truvka',species:'dog',breed:'Pig',sex:'female',pigsBunnies:true}),
 newBunny:pet({name:'Klozva',species:'cat',breed:'Bunny',sex:'male',pigsBunnies:true}),
});
// The names a test gives a pet itself: a check adopting through the game's own Adoption Center types one into the
// naming dialog, a check naming a litter types them into the birth certificate (dialog 188), a check renaming a pet
// types one into the Rename dialog (160), a unit test gives one to a pet row of its own. The pet is not one of the
// table's, so the role is only the order: a test with several such pets names them in this order, which is also their
// name order.
export const ADOPTION_NAMES=Object.freeze({adopted:'Bemrix',secondAdopted:'Fazrel',thirdAdopted:'Gimbro',fourthAdopted:'Hesvan'});
// The names a test writes itself into a pet file of an older game, which that game's import gives the pet: a Petz II
// save (petzII, secondPetzII), a Catz 1.0 cat (catz1, secondCatz1, thirdCatz1) and a Dogz 1.0 dog (dogz1). A Petz 3 or
// Petz 4 pet is not written by hand: it is a role of TEST_PETS built in Petz 4's form (build-test-pets.mjs, petz4).
export const LEGACY_NAMES=Object.freeze({petzII:'Ombrel',secondPetzII:'Tazmol',catz1:'Nubrik',secondCatz1:'Vosket',thirdCatz1:'Ruxani',dogz1:'Jorvex'});
