/* Offline only. Reuse the shared standing-hull and bidirectional grid routines.
 * The map has no actors or moving solids. Test two actual inline goal volumes.
 */
#include "points.h"
#define walk_check old_map_walk_check
#include "walkcheck.h"
#undef walk_check

static model_t *goals[2];
static void remember_goal(model_t *model) {
    if(rescue_zones>=2 || FBitSet(model->flags,MODEL_HAS_ORIGIN))
        Host_Error("Unexpected target volume");
    int slot = -1;
    for(int i=0;i<2;i++){
        float x=(model->mins[0]+model->maxs[0])*.5f-site[i][0];
        float y=(model->mins[1]+model->maxs[1])*.5f-site[i][1];
        if(fabsf(x)<.1f && fabsf(y)<.1f) slot=i;
    }
    if(slot<0 || goals[slot]) Host_Error("Missing or moved target");
    goals[slot]=model;
    rescue_zones++;
}
static int walk_check(model_t *mod) {
    if(teamA!=16 || teamB!=16 || actors || rescue_zones!=2)
        Host_Error("Expected two targets and sixteen starts per side");
    floor_point=&mod->hulls[0];
    for(int axis=0;axis<3;axis++){
        if(mod->hulls[1].clip_mins[axis]!=host.player_mins[0][axis] ||
           mod->hulls[1].clip_maxs[axis]!=host.player_maxs[0][axis])
            Host_Error("Unexpected player hull");
    }
    for(int i=0;i<2;i++) {
        rescue=goals[i];
        vec3_t center={site[i][0],site[i][1],.125f-host.player_mins[0][2]};
        if(!inside_trigger(center)||!standing(&mod->hulls[1],center))
            Host_Error("Inaccessible target centre");
        physent_t ground={0};
        ground.model=mod;
        vec3_t a={center[0],center[1],2},b={center[0],center[1],-2};
        msurface_t *surf=PM_TraceSurface(&ground,a,b);
        if(!surf || !surf->texinfo || !surf->texinfo->texture)
            Host_Error("Target has no ground texture");
        for(int n=0;n<64;n++) {
            float angle=n*M_PI/32;
            float dx=cosf(angle)*site[i][2],dy=sinf(angle)*site[i][2];
            vec3_t in={center[0]+.96f*dx,center[1]+.96f*dy,center[2]};
            vec3_t out={center[0]+1.04f*dx,center[1]+1.04f*dy,center[2]};
            if(!inside_trigger(in)||inside_trigger(out)) Host_Error("Wrong target footprint");
        }
        printf("SITE %c center=(%.0f %.0f) ground=%s radial_checks=128\n",
            'A'+i,center[0],center[1],surf->texinfo->texture->name);
        if(!flat_walk(mod,center,8,0)||!flat_walk(mod,center,5,2.25f))return 0;
    }
    return 1;
}
