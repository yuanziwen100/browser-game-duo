import {workshop} from './harbor-art.js';
import {harborGround} from './harbor-art-ground.js';
import {skyline} from './harbor-art-skyline.js';
import {quay} from './harbor-art-quay.js';
import {architecture} from './harbor-art-buildings.js';

export function harborView(parent,m){
 const ground=harborGround(parent,m),ctx=workshop(parent,m);
 architecture(ctx);quay(ctx);skyline(ctx);
 ctx.finish();
 return {update:ground.update,reflect:ground.reflect}
}
