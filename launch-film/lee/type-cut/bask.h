struct TypeRun{
 CTLineRef run;
 CGRect rect;
 D size;
};
TypeRun typeset(string str,D sz,int face,D tracking){
 static map<string,TypeRun> runs;
 string id=str+to_string(sz)+to_string(face)+to_string(tracking);
 if(runs.count(id))return runs[id];
 CTFontRef font;
 if(face==0){
  static CGFontRef geist=[](){
   auto p=CGDataProviderCreateWithFilename("../../client/node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf");
   auto f=CGFontCreateWithDataProvider(p);CGDataProviderRelease(p);return f;
  }();
  font=CTFontCreateWithGraphicsFont(geist,sz,nullptr,nullptr);
 }else font=CTFontCreateWithName(face==1?CFSTR("Baskerville-Italic"):face==2?CFSTR("HelveticaNeue-Medium"):CFSTR("Georgia-Italic"),sz,0);
 auto line=CFStringCreateWithCString(0,str.c_str(),kCFStringEncodingUTF8);
 D kern=sz*tracking;auto num=CFNumberCreate(0,kCFNumberDoubleType,&kern);
 const void *keys[]={kCTFontAttributeName,kCTKernAttributeName,kCTForegroundColorFromContextAttributeName},*values[]={font,num,kCFBooleanTrue};
 auto dict=CFDictionaryCreate(0,keys,values,3,&kCFTypeDictionaryKeyCallBacks,&kCFTypeDictionaryValueCallBacks);
 auto a=CFAttributedStringCreate(0,line,dict);
 auto run=CTLineCreateWithAttributedString(a);
 CGRect r=CTLineGetBoundsWithOptions(run,kCTLineBoundsUseGlyphPathBounds);
 CFRelease(a);CFRelease(dict);CFRelease(num);CFRelease(line);CFRelease(font);
 return runs[id]={run,r,sz};
}
const int forest=0x102d27;
void rise(TypeRun a,D left,D base,D start,D fade,int tone=forest){
 if(t<start||fade<=0)return;
 D amt=1-pow(1-q(start,start+.59),3.65),s=a.size;
 push(left,base,1,0,fade*e(start,start+.315));
 CGContextClipToRect(c,CGRectMake(-.06*s,-1.06*s,a.rect.size.width+.14*s,1.37*s));
 CGContextTranslateCTM(c,-a.rect.origin.x,(1-amt)*s*.74);
 CGContextScaleCTM(c,1,-1);
 CGContextSetTextMatrix(c,CGAffineTransformIdentity);
 CGContextSetTextPosition(c,0,0);
 if(tone==0){
  CGContextSetTextDrawingMode(c,kCGTextClip);
  CTLineDraw(a.run,c);
  CGFloat colors[]={.015,.238,.203,1,.03,.49,.365,1,.024,.30,.266,1};
  auto grad=CGGradientCreateWithColorComponents(cs,colors,nullptr,3);
  CGContextDrawLinearGradient(c,grad,CGPointMake(0,0),CGPointMake(a.rect.size.width,.45*s),kCGGradientDrawsBeforeStartLocation|kCGGradientDrawsAfterEndLocation);CGGradientRelease(grad);
 }else{col(tone);CTLineDraw(a.run,c);}
 end();
}
void phrase(vector<string> parts,D sz,D base,D start,D fade,bool italic=false){
 D gap=sz*(italic?.185:.204),w=-gap;
 vector<TypeRun> items;
 for(auto v:parts){auto m=typeset(v,sz,italic?1:0,italic?-.029:-.054);items.push_back(m);w+=gap+m.rect.size.width;}
 D pos=-w/2;
 for(auto m:items){rise(m,pos,base,start,fade,italic?0:forest);pos+=m.rect.size.width+gap;start+=.094;}
}
void heading(bool outro,D fade){
 D at=outro?20.91:4.82,base=outro?14:88;
 auto left=typeset("Lee",182,2,-.055);
 auto right=typeset("Deep",211,1,-.026);
 D x=(outro?217:299)-(left.rect.size.width+34+right.rect.size.width)/2;
 if(!outro){
  auto label=typeset("MEET",38,2,.17);
  rise(label,x+3,-100,4.58,fade,0x47665a);
  D s=x+label.rect.size.width+30;
  line(s,-114,s+126*o(4.68,5.24),-114,2,0x598b7c,fade*.68*e(4.68,4.94));
 }
 rise(left,x,base,at,fade);
 rise(right,x+left.rect.size.width+34,base,at+.126,fade,0);
}
