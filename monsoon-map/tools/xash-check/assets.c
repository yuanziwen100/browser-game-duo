#include "offline.h"
#include "imagelib.h"
#include "soundlib.h"
#include <math.h>
#include <stdint.h>

// Public functions from ref/common/ref_skybox.c, built in REF_DLL mode.
extern const int r_skyTexOrder[6];
int R_SkyboxAxisFromDir(const vec3_t dir);
qboolean R_SkyboxProject(const vec3_t dir, int axis, float *s, float *t);
static const char *side[6] = {"rt","bk","lf","ft","up","dn"};
static byte *pixels[6];
enum { size = 512 };

// The fixture accepts PCM only. A file with an MPEG payload must fail.
qboolean Sound_LoadMPG(const char *name, const byte *buffer, fs_offset_t bytes) {
    Host_Error("Unexpected MPEG stream in %s", name);
}
static const byte *sample(const vec3_t d, int a) {
    float s=0, t=0;
    if (!R_SkyboxProject(d,a,&s,&t)) Host_Error("Sky projection failed");
    int x=lroundf((s+1)*(size-1)*.5f), y=lroundf((1-t)*(size-1)*.5f);
    if (x<0 || x>=size || y<0 || y>=size) Host_Error("Bad sky coordinate");
    return pixels[r_skyTexOrder[a]]+4*(y*size+x);
}
static void sky(void) {
    int tested=0, bad=0;
    for(int i=0; i<6; i++) {
        char name[96];
        snprintf(name,sizeof(name),"gfx/env/mlstorm%s.tga",side[i]);
        fs_offset_t bytes=0;
        byte *file=FS_LoadFile(name,&bytes,false);
        memset(&image,0,sizeof(image));
        if(!file || !Image_LoadTGA(name,file,bytes)) Host_Error("TGA decoder rejected %s",name);
        if(image.width!=size||image.height!=size||!image.rgba) Host_Error("Unexpected sky face size");
        pixels[i]=image.rgba;
        Mem_Free(file);
    }
    for(int i=0;i<3;i++) for(int j=i+1;j<3;j++)
      for(int sign1=0;sign1<=1;sign1++) for(int sign2=0;sign2<=1;sign2++)
        for(int k=0;k<size;k++) {
            vec3_t d={0,0,0};
            d[i]=sign1?-1:1; d[j]=sign2?-1:1;
            d[3-i-j]=2.0*k/(size-1)-1;
            if(memcmp(sample(d,2*i+sign1),sample(d,2*j+sign2),4)) bad++;
            tested++;
        }
    vec3_t star={cos(112*M_PI/180),sin(112*M_PI/180),tan(13*M_PI/180)};
    int axis=R_SkyboxAxisFromDir(star);
    const byte *color=sample(star,axis);
    printf("Image_LoadTGA 6x%dx%d, R_SkyboxProject edge samples %d, mismatches %d\n",size,size,tested,bad);
    printf("World yaw 112, elevation 13, face %s, RGB %u/%u/%u\n",side[r_skyTexOrder[axis]],color[0],color[1],color[2]);
    if(bad || color[0]<240 || color[1]<230 || color[2]<215) Host_Error("Sky directions do not match");
}
static void audio_test(void) {
    const char *name="sound/monsoon/drizzle.wav";
    fs_offset_t bytes=0;
    byte *file=FS_LoadFile(name,&bytes,false);
    if(!file || !Sound_LoadWAV(name,file,bytes)) Host_Error("Sound_LoadWAV failed");
    printf("Sound_LoadWAV rate=%d channels=%d bits=%d length=%u loop=%d start=%u\n",sound.rate,sound.channels,8*sound.width,sound.samples,!!FBitSet(sound.flags,SOUND_LOOPED),sound.loopstart);
    if(sound.rate!=22050||sound.samples!=485100||sound.width!=2||sound.channels!=1||
       !FBitSet(sound.flags,SOUND_LOOPED)||sound.loopstart!=0||!sound.wav) Host_Error("WAV loop did not survive decoding");
    int16_t *samples=(int16_t *)sound.wav;
    double rms=0;
    for(int i=1;i<sound.samples;i++) {
        double delta=samples[i]-samples[i-1];
        rms+=delta*delta;
    }
    printf("Sample jump at wrap %d, typical delta RMS %.1f\n",abs(samples[0]-samples[sound.samples-1]),sqrt(rms/(sound.samples-1)));
    Mem_Free(file);
}
// Direct bitmap decoder test matching the client's overview loader flag.
// Checks the authored color table and bottom-up pixel order independently.
static void overview(void) {
    const char *name="overviews/cs_monsoon.bmp";
    fs_offset_t bytes=0;
    char *config=(char *)FS_LoadFile("overviews/cs_monsoon.txt",&bytes,false);
    char token[MAX_TOKEN];
    int paths=0;
    if(!config) Host_Error("Missing overview text");
    char *cursor=config;
    while((cursor=COM_ParseFile(cursor,token,sizeof(token)))) {
        if(Q_stricmp(token,"image")) continue;
        cursor=COM_ParseFile(cursor,token,sizeof(token));
        if(!cursor || strcmp(name,token)) Host_Error("Bad overview image path");
        paths++;
    }
    Mem_Free(config);
    if(paths!=1) Host_Error("Expected one overview image reference");
    byte *file=FS_LoadFile(name,&bytes,false);
    memset(&image,0,sizeof(image));
    Image_SetForceFlags(IL_OVERVIEW);
    if(!file || !Image_LoadBMP(name,file,bytes)) Host_Error("Overview decoder rejected %s",name);
    Image_ClearForceFlags();
    if(image.width!=1024 || image.height!=768 || image.type!=PF_RGBA_32 || !image.rgba ||
       bytes!=1078+1024*768 || file[28]!=8) Host_Error("Invalid overview format");
    int transparent=0,bad=0;
    for(int y=0;y<image.height;y++) for(int x=0;x<image.width;x++) {
        byte index=file[1078+(image.height-1-y)*image.width+x];
        byte *color=file+54+4*index;
        byte *pixel=image.rgba+4*(y*image.width+x);
        if(color[0]==0 && color[1]==255 && color[2]==0) {
            transparent++;
            if(pixel[3]) bad++;
        } else if(color[2]!=pixel[0] || color[1]!=pixel[1] || color[0]!=pixel[2] || pixel[3]!=255) bad++;
    }
    printf("Image_LoadBMP %dx%d transparent=%d opaque=%d mismatches=%d image_path=ok\n",
           image.width,image.height,transparent,image.width*image.height-transparent,bad);
    if(bad || !transparent || transparent>=image.width*image.height) Host_Error("Overview content mismatch");
    Mem_Free(file);
}
int main(int argc,char **argv) {
    host.mempool=Mem_AllocPool("Offline host");
    host.imagepool=Mem_AllocPool("Sky faces");
    host.soundpool=Mem_AllocPool("Ambience");
    local_fs();
    sky();
    if(argc==2 && !strcmp(argv[1],"overview")) overview();
    audio_test();
    Mem_Check();
    g_fsapi.ShutdownStdio();
    Mem_FreePool(&host.imagepool);
    Mem_FreePool(&host.soundpool);
    Mem_FreePool(&host.mempool);
    return 0;
}
