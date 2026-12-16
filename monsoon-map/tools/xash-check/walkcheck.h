/* Connectivity checks for the flat ground in the original cs_monsoon level.
 * Only static world collision is used. No path or pathfinding state is stored.
 * A point on the ground uses the standard 32x32x72 standing collision hull.
 */
static int spawn_group[256], actors, rescue_zones;
static vec3_t people[32];
static model_t *rescue;
static hull_t *floor_point;

typedef struct {
    hull_t *human;
    float z, x0, y0;
    int step, nx, ny;
    int *group;
} walk_grid_t;

static pmtrace_t trace_segment(hull_t *hull, vec3_t a, vec3_t b) {
    pmtrace_t tr={0};
    tr.allsolid=true;
    tr.fraction=1;
    VectorCopy(b,tr.endpos);
    PM_RecursiveHullCheck(hull,hull->firstclipnode,0,1,a,b,&tr);
    return tr;
}
static int sweep(hull_t *hull, vec3_t a, vec3_t b) {
    pmtrace_t tr=trace_segment(hull,a,b);
    return !tr.startsolid && !tr.allsolid && tr.fraction==1 && !tr.inwater;
}
static int standing(hull_t *hull, vec3_t at) {
    if(PM_HullPointContents(hull,hull->firstclipnode,at)!=CONTENTS_EMPTY) return 0;
    // Exclude standing with only a corner of the hull over a ledge.
    vec3_t above={at[0],at[1],.125f},below={at[0],at[1],-.125f};
    if(PM_HullPointContents(floor_point,floor_point->firstclipnode,above)!=CONTENTS_EMPTY ||
       PM_HullPointContents(floor_point,floor_point->firstclipnode,below)!=CONTENTS_SOLID) return 0;
    vec3_t down={at[0],at[1],at[2]-2};
    pmtrace_t tr=trace_segment(hull,at,down);
    return !tr.startsolid && !tr.allsolid && tr.fraction<1 && tr.plane.normal[2]>.999f
        && fabsf(tr.endpos[2]+host.player_mins[0][2])<.05f;
}
static int passage(walk_grid_t *grid,vec3_t a,vec3_t b) {
    vec3_t mid={(a[0]+b[0])*.5f,(a[1]+b[1])*.5f,grid->z};
    return standing(grid->human,mid) && sweep(grid->human,a,b) && sweep(grid->human,b,a);
}
static int walk_root(walk_grid_t *grid,int i) {
    if(grid->group[i]<0) return -1;
    while(grid->group[i]!=i) {
        grid->group[i]=grid->group[grid->group[i]];
        i=grid->group[i];
    }
    return i;
}
static void walk_join(walk_grid_t *grid,int i,int j,vec3_t a,vec3_t b) {
    int g1=walk_root(grid,i),g2=walk_root(grid,j);
    if(g2<0 || g1==g2 || !passage(grid,a,b)) return;
    if(g1>g2) grid->group[g1]=g2;
    else grid->group[g2]=g1;
}
static int attach(walk_grid_t *g,vec3_t start,int group) {
    vec3_t p={start[0],start[1],g->z};
    if(!standing(g->human,p) || !sweep(g->human,start,p)) return -1;
    int col=(int)roundf((p[0]-g->x0)/g->step);
    int row=(int)roundf((p[1]-g->y0)/g->step);
    for(int y=row-1;y<=row+1;y++) for(int x=col-1;x<=col+1;x++) {
        if(x<0 || y<0 || x>=g->nx || y>=g->ny) continue;
        int j=walk_root(g,y*g->nx+x);
        if(j<0 || (group>=0 && j!=group)) continue;
        vec3_t near={g->x0+x*g->step,g->y0+y*g->step,g->z};
        if(passage(g,p,near)) return j;
    }
    return -1;
}
static int inside_trigger(vec3_t p) {
    hull_t *point=&rescue->hulls[0];
    return PM_HullPointContents(point,point->firstclipnode,p)==CONTENTS_SOLID;
}
/* Sample the actual inline trigger and trace its footprint onto world geometry.
 * Mod_LoadSubmodels pads the raw model bounds by one unit on each side.
 */
static int deck_check(model_t *mod,vec3_t center) {
    physent_t terrain={0};
    terrain.model=mod;
    int tested=0,covered=0,deck=0;
    float lo[2]={rescue->mins[0]+1.25f,rescue->mins[1]+1.25f};
    float hi[2]={rescue->maxs[0]-1.25f,rescue->maxs[1]-1.25f};
    int nx=(int)ceilf((hi[0]-lo[0])/8), ny=(int)ceilf((hi[1]-lo[1])/8);
    if(nx<=0 || ny<=0 || nx>4096 || ny>4096) Host_Error("Invalid trigger bounds");
    for(int row=0;row<=ny;row++) for(int col=0;col<=nx;col++) {
        vec3_t p={lo[0]+col*(hi[0]-lo[0])/nx,lo[1]+row*(hi[1]-lo[1])/ny,center[2]};
        vec3_t start={p[0],p[1],1},end={p[0],p[1],-1};
        tested++;
        if(inside_trigger(p)) covered++;
        msurface_t *face=PM_TraceSurface(&terrain,start,end);
        if(face && face->texinfo && face->texinfo->texture &&
            !Q_stricmp(face->texinfo->texture->name,"mn_pier")) deck++;
    }
    int ok=inside_trigger(center) && standing(&mod->hulls[1],center);
    printf("DECK samples=%d trigger_interior=%d mn_pier=%d center_standing=%d\n",
           tested,covered,deck,ok);
    return ok && deck==tested && covered==tested;
}
static int flat_walk(model_t *mod,vec3_t center,int step,float phase) {
    walk_grid_t g={0};
    g.human=&mod->hulls[1];
    g.z=center[2];
    g.x0=world.mins[0]+phase;
    g.y0=world.mins[1]+phase;
    g.step=step;
    g.nx=1+(int)floorf((world.maxs[0]-g.x0)/step);
    g.ny=1+(int)floorf((world.maxs[1]-g.y0)/step);
    if(g.nx<=0 || g.ny<=0 || g.nx>4096 || g.ny>4096) Host_Error("Bad grid size");
    g.group=malloc(sizeof(int)*g.nx*g.ny);
    if(!g.group) Host_Error("Grid allocation failed");
    int valid=0,interior=0,accessible=0;
    for(int y=0;y<g.ny;y++) for(int x=0;x<g.nx;x++) {
        int i=y*g.nx+x;
        vec3_t p={g.x0+x*step,g.y0+y*step,g.z};
        g.group[i]=-1;
        if(!standing(g.human,p)) continue;
        valid++;
        g.group[i]=i;
        if(x) {
            vec3_t west={p[0]-step,p[1],g.z};
            walk_join(&g,i,i-1,p,west);
        }
        if(y) {
            vec3_t south={p[0],p[1]-step,g.z};
            walk_join(&g,i,i-g.nx,p,south);
        }
    }
    int root=attach(&g,center,-1);
    if(root<0) Host_Error("Trigger center not attached");
    for(int y=0;y<g.ny;y++) for(int x=0;x<g.nx;x++) {
        int i=y*g.nx+x;
        if(g.group[i]<0) continue;
        vec3_t p={g.x0+x*step,g.y0+y*step,g.z};
        if(!inside_trigger(p)) continue;
        interior++;
        if(walk_root(&g,i)==root) accessible++;
    }
    int connected[3]={0};
    for(int i=0;i<total;i++) {
        if(attach(&g,spawns[i],root)==root) connected[spawn_group[i]]++;
        else printf("BLOCKED start %d xyz=(%.2f %.2f %.2f)\n",i+1,spawns[i][0],spawns[i][1],spawns[i][2]);
    }
    int grounded=0;
    for(int i=0;i<actors;i++) {
        // hostage_entity origins are at the feet, player origins at the center.
        vec3_t from={people[i][0],people[i][1],people[i][2]-host.player_mins[0][2]};
        vec3_t down={from[0],from[1],g.z-2};
        pmtrace_t tr=trace_segment(g.human,from,down);
        int ok=!tr.startsolid && !tr.allsolid && tr.fraction<1 && tr.plane.normal[2]>.999f &&
            fabsf(tr.endpos[2]+host.player_mins[0][2])<.05f;
        if(ok) grounded++;
        if(ok && attach(&g,from,root)==root) connected[0]++;
        else printf("BLOCKED actor %d xyz=(%.2f %.2f %.2f)\n",i+1,people[i][0],people[i][1],people[i][2]);
    }
    printf("WALK spacing=%d phase=%.2f standing_cells=%d trigger_connected=%d/%d "
           "grounded=%d/%d actors=%d/%d group1=%d/%d group2=%d/%d\n",
           step,phase,valid,accessible,interior,grounded,actors,connected[0],actors,
           connected[1],teamA,connected[2],teamB);
    free(g.group);
    return interior>0 && accessible==interior && grounded==actors && connected[0]==actors &&
        connected[1]==teamA && connected[2]==teamB;
}
static int walk_check(model_t *mod) {
    if(!actors && !rescue_zones) return 1;
    if(actors!=4 || rescue_zones!=1 || !rescue || teamA!=16 || teamB!=16)
        Host_Error("Expected four actor origins, one rescue trigger and sixteen starts per team");
    if(FBitSet(rescue->flags,MODEL_HAS_ORIGIN)) Host_Error("Expected world-aligned trigger");
    for(int i=0;i<3;i++)
        if(mod->hulls[1].clip_mins[i]!=host.player_mins[0][i] ||
           mod->hulls[1].clip_maxs[i]!=host.player_maxs[0][i])
            Host_Error("Non-standard standing hull");
    vec3_t center={(rescue->mins[0]+rescue->maxs[0])*.5f,
                   (rescue->mins[1]+rescue->maxs[1])*.5f,
                   .125f-host.player_mins[0][2]};
    floor_point=&mod->hulls[0];
    int ok=deck_check(mod,center);
    ok &= flat_walk(mod,center,8,0);
    ok &= flat_walk(mod,center,5,2.25f);
    return ok;
}
