// One cached, hair-only tone pass. Alpha is preserved; the photo never enters this canvas.
function prepareHairTexture(image,style,factory){
 if(!style.hairTone||!factory)return image
 const canvas=factory(image.width,image.height),ctx=canvas.getContext('2d')
 ctx.drawImage(image,0,0);ctx.globalCompositeOperation='source-atop'
 ctx.fillStyle=`rgba(10,9,8,${style.hairTone})`;ctx.fillRect(0,0,image.width,image.height)
 ctx.globalCompositeOperation='source-over';return canvas
}
module.exports={prepareHairTexture}
