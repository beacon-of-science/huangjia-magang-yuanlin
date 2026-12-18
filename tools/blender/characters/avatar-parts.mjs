// Feed the original campus portrait, polo, backpack and sneaker details to Blender.
// Run by avatar.py over stdout, without a temporary interchange file.
import {Group} from 'three'
import {makeStudent} from '../../../src/actors/avatar/avatar-student.js'
import {hairStyles} from '../../../src/actors/wardrobe/hair-styles.js'

const {body,limbs,face}=makeStudent(new Group(),0xfffbef,0x22475b,true,0)
function data({geometry:g}){
  return {vertices:[...g.attributes.position.array],colors:[...g.attributes.color.array],
    triangles:[...g.index.array],blink:g.morphAttributes.position?.[0]&&[...g.morphAttributes.position[0].array]}
}
const male=data(face),shirt=data(body.children.find(o=>o.isMesh))
face.userData.setGender(true)
process.stdout.write(JSON.stringify({hairStyles,male,female:data(face),shirt,shoe:data(limbs[0].foot.children[0])}))
