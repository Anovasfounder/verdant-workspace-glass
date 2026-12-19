int main(int argc,char**argv){
 W=atoi(argv[1]);H=W*9/16;cs=CGColorSpaceCreateDeviceRGB();
 FILE*f=fopen("../lee/bento/metrics.txt","r");for(int i=0;i<95;i++)fscanf(f,"%lf %lf",adv+i,offsetX+i);fclose(f);
 f=fopen("dots.bin","rb");fread(logo,1,sizeof logo,f);fclose(f);
 vector<unsigned char>buf(W*H*4),night,day;
 c=CGBitmapContextCreate(buf.data(),W,H,8,W*4,cs,kCGImageAlphaNoneSkipFirst|kCGBitmapByteOrder32Little);
 CGContextTranslateCTM(c,W/2,H/2);CGContextScaleCTM(c,W/1920.,-W/1920.);
 CGContextSetLineCap(c,kCGLineCapRound);CGContextSetLineJoin(c,kCGLineJoinRound);
 img("night",0,0,1920,1080);night=buf;img("day",0,0,1920,1080);day=buf;
 for(int i=atoi(argv[2]);i<atoi(argv[3]);i+=atoi(argv[4])){
 t=i/60.;auto &bg=(t<6.18||(t>=29.28&&t<35.52))?night:day;
 memcpy(buf.data(),bg.data(),buf.size());if(t<7.92)intro();
 scene();
 fwrite(buf.data(),1,buf.size(),stdout);if(i%120==0)fprintf(stderr,"%g s\n",t);
 }}
