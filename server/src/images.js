import sharp from 'sharp';
import {AppError,requireValue} from './security.js';
export async function validateImage(buffer,kind){
 requireValue(Buffer.isBuffer(buffer)&&buffer.length>20&&buffer.length<10*1024*1024,'IMAGE_SIZE','请选择小于10MB的完整图片',413);
 let meta;try{meta=await sharp(buffer,{limitInputPixels:2*1024*1024,failOn:'warning'}).metadata();await sharp(buffer,{limitInputPixels:2*1024*1024,failOn:'warning'}).raw().toBuffer()}catch{throw new AppError('IMAGE_INVALID','图片无法解码，请重新选择')}
 requireValue((kind==='bangs'?['jpeg','png']:['jpeg']).includes(meta.format),'IMAGE_FORMAT',kind==='bangs'?'刘海预览支持JPEG或PNG':'完整发型预览请使用JPEG');
 requireValue(meta.width>=128&&meta.height>=128&&Math.max(meta.width,meta.height)<=1024,'IMAGE_DIMENSIONS','照片长边须不超过1024像素，宽高至少128像素');
 // Face count, pose, face width and shoulders require actual detector/vendor checks.
 // They are never inferred from the dimensions or trusted from client flags.
 return {buffer,mime:meta.format==='png'?'image/png':'image/jpeg',width:meta.width,height:meta.height,localFaceValidation:false};
}
export async function demoJpeg(file){return sharp(file).resize({width:512,height:512,fit:'inside',withoutEnlargement:true}).jpeg({quality:88}).toBuffer()}
