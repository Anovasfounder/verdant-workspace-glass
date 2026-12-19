#include <CoreGraphics/CoreGraphics.h>
#include <CoreText/CoreText.h>
#include <cmath>
#include <vector>
#include <cstdio>
#include <string>
using namespace std;
int main(){
int i=0;
FILE*metrics=fopen("metrics.txt","w");
for(int n=32;n<127;n++){
 char label[]={char(n),0};
 double size=460,weight=.275,spacing=-.016*size;
 auto base=CTFontCreateUIFontForLanguage(kCTFontUIFontSystem,size,nullptr);
 auto v=CFNumberCreate(0,kCFNumberDoubleType,&weight);auto k=CFNumberCreate(0,kCFNumberDoubleType,&spacing);
 const void *wk[]={kCTFontWeightTrait}, *wv[]={v};
 auto tr=CFDictionaryCreate(0,wk,wv,1,&kCFTypeDictionaryKeyCallBacks,&kCFTypeDictionaryValueCallBacks);
 const void *tk[]={kCTFontTraitsAttribute},*tv[]={tr};
 auto a=CFDictionaryCreate(0,tk,tv,1,&kCFTypeDictionaryKeyCallBacks,&kCFTypeDictionaryValueCallBacks);
 auto desc=CTFontDescriptorCreateWithAttributes(a);
 auto font=CTFontCreateCopyWithAttributes(base,size,nullptr,desc);
 if(!i){CFShow(CTFontCopyPostScriptName(font));CFShow(CTFontCopyTraits(font));}
 auto s=CFStringCreateWithCString(nullptr,label,kCFStringEncodingUTF8);
 const void *keys[]={kCTFontAttributeName,kCTKernAttributeName,kCTForegroundColorFromContextAttributeName},*vals[]={font,k, kCFBooleanTrue};
 auto attr=CFDictionaryCreate(0,keys,vals,3,&kCFTypeDictionaryKeyCallBacks,&kCFTypeDictionaryValueCallBacks);
 auto str=CFAttributedStringCreate(0,s,attr);auto l=CTLineCreateWithAttributedString(str);
 auto rect=CTLineGetBoundsWithOptions(l,kCTLineBoundsUseGlyphPathBounds);
 fprintf(metrics,"%g %g\n",CTLineGetTypographicBounds(l,0,0,0),n==32?0.:rect.origin.x);
 int w=ceil(rect.size.width)+80,h=620;
 vector<unsigned char>buf(w*h);
 auto c=CGBitmapContextCreate(buf.data(),w,h,8,w,CGColorSpaceCreateDeviceGray(),kCGImageAlphaNone);
 CGContextSetTextPosition(c,40-rect.origin.x,160);
 CGContextSetGrayFillColor(c,1,1);CTLineDraw(l,c);
 FILE*f=fopen(("/private/tmp/leeGlyph"+to_string(i++)+".raw").c_str(),"wb");fwrite(buf.data(),1,buf.size(),f);fclose(f);CGContextRelease(c);
}}
