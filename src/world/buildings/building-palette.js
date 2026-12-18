// Unlit sRGB material targets. See Building-colors.md for samples and scope.
const slate={roof:'slate',roofColor:0x465872,wall:0xb46250,trim:0xe7dfd1}
const gold={...slate,roof:'terra',roofColor:0xde9335,roofTone:'gold-orange',wall:0xb6513c}
const residence={...slate,wall:0xb77466}
const dining={...slate,roofColor:0x41516a,wall:0xae6655}
const library={...slate,wall:0xab5d50}
const sports={...slate,wall:0xc27961}
const palettes=new Map()

// IDs are the entrance indices in places.js, including the tower and shared hall.
function group(ids,colors,confidence,evidence,uncertainty){
  const value={...colors,confidence,evidence,uncertainty}
  for(const id of ids){
    if(palettes.has(id))throw new Error(`Duplicate palette for site ${id}`)
    palettes.set(id,value)
  }
}

group([0],gold,'confirmed','overview.jpg, flag-00.jpeg, SMU 14864 photo 4','Roof and red facade confirmed, exact glaze and paint unknown.')
group([35],gold,'confirmed','plaza.jpg, overview.jpg','Three roof tiers share one glaze target.')
group([1,36],library,'confirmed','library.jpg, reference-library-entry.jpeg','Centre and wings share the same finish target.')
group([44],library,'type-based','Library east wing, site 1','No independent hall elevation.')
group([2,5,16,17,18,33],{...slate,wall:0xbd6045},'type-based','spring.jpg, springPassage.png','Chunhua complex confirmed, individual wings and tower extrapolated.')
group([3,4,19,20,21,34],slate,'type-based','autumn.jpg, SMU 14864 photo 3','Qiushi complex confirmed, individual wings and tower extrapolated.')
group([7],sports,'confirmed','arena.jpg','Main hall only, no independent evidence for adjacent halls.')
group([8,9,11,12,29,31],residence,'type-based','Four college entrances, SMU 14864 photo 3','Entrance brick and roof family visible, building numbers and rear walls unresolved.')
group([13,26,27,28,30,32],residence,'type-based','SMU 14864 photo 3, colleges.jpeg','Residence group only, no individual facade match.')
group([14],dining,'type-based','SMU 95716, reference-taoran.jpeg','Dark tiled canopy and red brick confirmed, full roof inferred.')
group([22],{...slate,roofColor:0x414957,wall:0x9d4939},'type-based','overview.jpg, tower.png, BV1Sm41197KE 78-82 s','Dark eaves, hue uncertain in backlight.')
group([23],{...slate,wall:0xb56f62},'type-based','SMU 16881, faculty-rehab.jpg','Project plate, not a complete survey of current elevations.')
group([40],{...slate,wall:0xc37359},'type-based','SMU 16811, faculty-bme.png','Upper brick and light base, roof inferred from project plate.')
group([6,39],slate,'unconfirmed','Campus plan and teaching complex','No matched exterior. Both finishes are provisional.')
group([10,15,25],residence,'unconfirmed','Campus plan and residential area','Staff, residential and clinic buildings lack individual finish evidence.')
group([24],slate,'unconfirmed','Campus plan, Ruyifang','Shopfront and main roof unverified. Campus colors used provisionally.')
group([37,38],sports,'unconfirmed','Sports area, arena.jpg','Adjacent hall colors only. Neither annex identified independently.')
group([41],dining,'unconfirmed','Visitor map 21','Both finishes borrowed from Taoran, not a photo of the second canteen.')
group([42],{...residence,roof:'flat',roofColor:0xaba9a2},'unconfirmed','Visitor map 36','Flat deck follows the current model. Wall and roof unverified.')
group([43],residence,'unconfirmed','Visitor map 34','Student residence colors only. No matched elevation.')

export const buildingPaletteCount=palettes.size

export function buildingPalette(siteId){
  const value=palettes.get(siteId)
  if(!value)throw new RangeError(`Unknown building site ${siteId}`)
  return {...value}
}
