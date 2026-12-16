import {V} from './kit.js';
import {clamp,step} from './math.js';
// The result stays interactive as the camera cranes away from the pier.
export function departure(t,cam,camp){
 const {sin,min}=Math;
 const f=clamp(t/8.7),travel=.867*f*f+.133*f;
 const boat=camp.boat;
 boat.position.x=14.2*travel;boat.position.z=36.97+4.56*travel*travel;
 boat.rotation.y=-Math.atan(.642*travel);
 const rise=step(0,1.12,f),narrow=step(1.47,.47,cam.aspect);
 cam.position.set(-4.05+7.62*f,1.53+rise*4.84+.035*sin(t*2.296)+2.17*narrow,42.98+6.71*f+1.39*narrow);
 cam.lookAt(boat.position.x,1.18+.91*rise,boat.position.z);
 cam.fov=50+rise*2.67+37.5*narrow;cam.rotateOnWorldAxis(new V(0,1,0),(1-narrow)*(.084+.203*step(.12,2.37,t)));
 cam.rotateX(-.333*narrow);
 cam.rotateZ(.019*(1-f)*sin(t*1.314));
 cam.updateProjectionMatrix()
}
