/* Rychlé zastínění vrcholů (totéž co zastin() ve stavebnice.mjs). gcc -O3 -march=native -ffast-math -pthread ao.c -o ao -lm
 * stdin: i32 nv, nt, mv, mt, paprsku; f32 dosah; P[nv*3] N[nv*3] S[nv*3] (těžiště sousedů), Q[mv*3], I[mt*3] (stínící síť); stdout: f32[nv] */
#include <math.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef float f; typedef int32_t i32;
#include <stdint.h>
static f *P,*N,*S,*Q,*T,*C,*A; static int *I,*tr; static int nv,nt,mt,mv,R; static f D; typedef struct{f mn[3],mx[3];int l,n;}U; static U*u; static int uc; static f (*sm)[3];
static int stav(int a,int b){int i=uc++;U*x=u+i;f c0[3]={9,9,9},c1[3]={-9,-9,-9};for(int k=0;k<3;k++)x->mn[k]=9,x->mx[k]=-9;
 for(int q=a;q<b;q++)for(int k=0;k<3;k++){f c=C[tr[q]*3+k];if(c<c0[k])c0[k]=c;if(c>c1[k])c1[k]=c;for(int v=0;v<3;v++){f p=Q[I[tr[q]*3+v]*3+k];if(p<x->mn[k])x->mn[k]=p;if(p>x->mx[k])x->mx[k]=p;}}
 int o=0;for(int k=1;k<3;k++)if(c1[k]-c0[k]>c1[o]-c0[o])o=k; if(b-a<=4||c1[o]-c0[o]<1e-7){x->l=a;x->n=b-a;return i;}
 f m=(c0[o]+c1[o])/2;int p=a,q=b-1;while(p<=q){if(C[tr[p]*3+o]<m)p++;else{int t=tr[p];tr[p]=tr[q];tr[q]=t;q--;}} if(p==a||p==b)p=(a+b)/2;
 stav(a,p);int r=stav(p,b);u[i].l=r;u[i].n=0;return i;}
static f hit(f*o,f*d){f v[3];for(int k=0;k<3;k++)v[k]=1/(fabsf(d[k])<1e-9f?1e-9f:d[k]);int z[128],s=0;z[s++]=0;f b=D;while(s){U*x=u+z[--s];f a=0,c=b;for(int k=0;k<3;k++){f p=(x->mn[k]-o[k])*v[k],q=(x->mx[k]-o[k])*v[k];if(p>q){f t=p;p=q;q=t;}if(p>a)a=p;if(q<c)c=q;}if(a>c)continue;
 if(!x->n){z[s++]=(int)(x-u)+1;z[s++]=x->l;continue;}
 for(f*t=T+x->l*9,*e=t+x->n*9;t<e;t+=9){f px=d[1]*t[8]-d[2]*t[7],py=d[2]*t[6]-d[0]*t[8],pz=d[0]*t[7]-d[1]*t[6],w=t[3]*px+t[4]*py+t[5]*pz;if(fabsf(w)<1e-14f)continue;w=1/w;f sx=o[0]-t[0],sy=o[1]-t[1],sz=o[2]-t[2],g=w*(sx*px+sy*py+sz*pz);if(g<0||g>1)continue;f qx=sy*t[5]-sz*t[4],qy=sz*t[3]-sx*t[5],qz=sx*t[4]-sy*t[3],h=w*(d[0]*qx+d[1]*qy+d[2]*qz);if(h<0||g+h>1)continue;f l=w*(t[6]*qx+t[7]*qy+t[8]*qz);if(l>1e-5f&&l<b)b=l;}}return b;}
static void*prace(void*a){for(int i=(int)(intptr_t)a;i<nv;i+=2){f*n=N+i*3,o[3],t[3],b[3];for(int k=0;k<3;k++)o[k]=P[i*3+k]*.94f+S[i*3+k]*.06f+n[k]*4e-4f;
 if(fabsf(n[1])<.9f){t[0]=n[2];t[1]=0;t[2]=-n[0];}else{t[0]=0;t[1]=-n[2];t[2]=n[1];}f l=sqrtf(t[0]*t[0]+t[1]*t[1]+t[2]*t[2]);for(int k=0;k<3;k++)t[k]/=l;b[0]=n[1]*t[2]-n[2]*t[1];b[1]=n[2]*t[0]-n[0]*t[2];b[2]=n[0]*t[1]-n[1]*t[0];
 f g=fmodf(i*.618034f,1)*6.2832f,cf=cosf(g),sf=sinf(g),s=0;for(int r=0;r<R;r++){f x=sm[r][0]*cf-sm[r][1]*sf,y=sm[r][0]*sf+sm[r][1]*cf,d[3];for(int k=0;k<3;k++)d[k]=t[k]*x+b[k]*y+n[k]*sm[r][2];f h=hit(o,d);s+=h>=D?1:powf(h/D,.6f)*.75f;}A[i]=s/R;}return 0;}
static void*cti(size_t n){void*p=malloc(n+4);if(fread(p,1,n,stdin)!=n)exit(2);return p;}
int main(void){int h[5];if(fread(h,4,5,stdin)!=5||fread(&D,4,1,stdin)!=1)return 2;nv=h[0];nt=h[1];mv=h[2];mt=h[3];R=h[4];(void)nt;P=cti(nv*12);N=cti(nv*12);S=cti(nv*12);Q=cti(mv*12);I=cti(mt*12);A=malloc(nv*4);C=malloc(mt*12);tr=malloc(mt*4);T=malloc(mt*36);u=malloc(sizeof(U)*2*mt);
 for(int i=0;i<mt;i++){tr[i]=i;for(int k=0;k<3;k++)C[i*3+k]=(Q[I[i*3]*3+k]+Q[I[i*3+1]*3+k]+Q[I[i*3+2]*3+k])/3;}stav(0,mt);
 for(int i=0;i<mt;i++){int*j=I+tr[i]*3;for(int k=0;k<3;k++){T[i*9+k]=Q[j[0]*3+k];T[i*9+3+k]=Q[j[1]*3+k]-Q[j[0]*3+k];T[i*9+6+k]=Q[j[2]*3+k]-Q[j[0]*3+k];}}
 sm=malloc(R*12);for(int i=0;i<R;i++){f r=sqrtf((i+.5f)/R),a=i*2.399963f;sm[i][0]=r*cosf(a);sm[i][1]=r*sinf(a);sm[i][2]=sqrtf(1-r*r);}
 pthread_t t[2];for(intptr_t i=0;i<2;i++)pthread_create(t+i,0,prace,(void*)i);for(int i=0;i<2;i++)pthread_join(t[i],0);fwrite(A,4,nv,stdout);return 0;}
