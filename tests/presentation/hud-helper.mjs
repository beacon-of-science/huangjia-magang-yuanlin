// Open the real shortcut menu for controls that moved out of the permanent HUD.
export const pressHud=(page,mobile)=>async selector=>{
  if(['#view','#map','#bag','#directory','#journal','#overview','#college','#pose','#run'].includes(selector))await revealHud(page,selector)
  return mobile?page.tap(selector):page.click(selector)
}
export async function revealHud(page,selector){
  const target=page.locator(selector)
  if(await page.locator('body.hud-hidden').count())await page.keyboard.press('F2')
  if(await target.count()&&await target.evaluate(node=>!!node.closest('#hudPopup'))){
    if(!await page.isVisible('#hudPopup'))await page.click('#hudMenu')
    if(await target.evaluate(node=>!!node.closest('#hudPreferences'))){
      if(!await page.isVisible('#hudPreferences'))await page.click('#hudSettings')
    }else if(await page.isVisible('#hudPreferences'))await page.click('#hudBack')
  }
  await target.waitFor({state:'visible'})
  return target
}
