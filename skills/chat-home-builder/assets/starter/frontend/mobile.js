'use strict';
// The mobile editor uses two scopes. Only the public app's local records are used.
window.createMobileAppearance=function({preferences,savePreferences,currentChat,change,uid,preferencesKey,enabled,legacy,toast}){
const $=id=>document.getElementById(id);
const overlay=$('chat-appearance-overlay');
const notice=document.createElement('div');notice.id='editor-toast';notice.hidden=true;
notice.setAttribute('role','status');overlay.append(notice);
const room=$('room'), root=document.documentElement;
let activeConversationId,editingChat=null,editSession=0;
const assetUrls=new Map(),draftImages=new Map();
const originId=id=>'appearance_'+id.replace(/[^a-z0-9_-]/ig,'').slice(0,64);
function sourceURL(id,blob){
  if(!id || !(blob instanceof Blob))return '';
  if(!assetUrls.has(id))assetUrls.set(id,URL.createObjectURL(blob));
  return assetUrls.get(id);
}
function showChatToast(message){
  if(!overlay.open)return toast(message);
  const note=$('editor-toast');note.textContent=message;note.hidden=false;
  clearTimeout(note.timeout);note.timeout=setTimeout(()=>note.hidden=true,3200);
}

var CHAT_APPEARANCE_DEFAULTS = Object.freeze({
  interfaceBorderEnabled:false,interfaceBorderColor:'#dedede',interfaceBorderWidth:1,interfaceBorderOpacity:1,
  interfaceBackgroundEnabled:false,interfaceBackgroundAssetId:'',interfaceBackgroundColor:'#f2f2f0',interfaceBackgroundScale:1,interfaceBackgroundPositionX:50,interfaceBackgroundPositionY:50,interfaceBackgroundBrightness:100,interfaceBackgroundContrast:100,interfaceBackgroundSaturation:100,interfaceOuterImageOpacity:1,interfaceOuterImageBlur:0,interfaceOuterPanelOpacity:.72,interfaceOuterPanelBlur:4,interfaceInnerImageOpacity:.65,interfaceInnerImageBlur:2,interfaceInnerPanelOpacity:.86,interfaceInnerPanelBlur:12,
  backgroundAssetId:'',backgroundColor:'#f2f2f0',backgroundOpacity:1,backgroundBlur:0,
  backgroundBrightness:100,backgroundContrast:100,backgroundSaturation:100,backgroundPosition:'center',
  backgroundPositionX:50,backgroundPositionY:50,backgroundScale:1,
  chromeSyncBubbleStyle:false,chromeMaterial:'original',chromeColor:'#f8f8f7',chromeOpacity:1,chromeBlur:0,chromeSaturation:135,
  chromeBorderMode:'original',chromeBorderColor:'#dedede',chromeBorderWidth:1,chromeBorderOpacity:1,chromeShadow:'original',
  chromeFontFamily:'serif',chromeTitleColor:'#252525',chromeTitleSize:17,chromeTitleWeight:500,chromeIconColor:'#252525',chromeIconSize:18,
  bubbleMaterial:'original',bubbleBlur:0,bubbleSaturation:100,bubbleGlassHighlight:65,bubbleGlassDepth:60,
  timeSize:10,timeOffset:0,timeVisible:true,pageTextColor:'#252525',pageTextSize:14,
  fontFamily:'serif',fontSize:13,fontWeight:400,fontItalic:false,lineHeight:1.5,letterSpacing:0,textShadow:'none',
  avatarMode:'none',avatarSize:28,avatarGap:8,selfAvatarAssetId:'',peerAvatarAssetId:'',selfAvatarText:'我',peerAvatarText:'',
  selfAvatarPanVersion:1,peerAvatarPanVersion:1,selfAvatarPositionX:50,selfAvatarPositionY:50,selfAvatarScale:1,peerAvatarPositionX:50,peerAvatarPositionY:50,peerAvatarScale:1,
  messageGap:6,groupGap:10,bubbleMaxWidth:88,unifiedBubbleColor:false,unifiedBubbleStyle:false,
  selfBubbleColor:'#747474',selfBubbleOpacity:1,selfTextColor:'#ffffff',selfTail:'corner',selfRadius:16,
  selfPaddingX:14,selfPaddingY:8,selfBorderColor:'#747474',selfBorderWidth:0,selfBorderOpacity:0,selfShadow:'none',
  peerBubbleColor:'#ffffff',peerBubbleOpacity:1,peerTextColor:'#252525',peerTail:'corner',peerRadius:16,
  peerPaddingX:14,peerPaddingY:8,peerBorderColor:'#252525',peerBorderWidth:0,peerBorderOpacity:0,peerShadow:'soft'
});
var CHAT_APPEARANCE_SCHEMA = {
  interfaceBorderEnabled:{type:'boolean'},interfaceBorderColor:{type:'color'},interfaceBorderWidth:{type:'number',min:0,max:4},interfaceBorderOpacity:{type:'number',min:0,max:1},
  interfaceBackgroundEnabled:{type:'boolean'},interfaceBackgroundAssetId:{type:'asset'},interfaceBackgroundColor:{type:'color'},interfaceBackgroundScale:{type:'number',min:1,max:4},interfaceBackgroundPositionX:{type:'number',min:0,max:100},interfaceBackgroundPositionY:{type:'number',min:0,max:100},interfaceBackgroundBrightness:{type:'number',min:40,max:160},interfaceBackgroundContrast:{type:'number',min:50,max:170},interfaceBackgroundSaturation:{type:'number',min:0,max:180},interfaceOuterImageOpacity:{type:'number',min:0,max:1},interfaceOuterImageBlur:{type:'number',min:0,max:6},interfaceOuterPanelOpacity:{type:'number',min:0,max:1},interfaceOuterPanelBlur:{type:'number',min:0,max:30},interfaceInnerImageOpacity:{type:'number',min:0,max:1},interfaceInnerImageBlur:{type:'number',min:0,max:6},interfaceInnerPanelOpacity:{type:'number',min:0,max:1},interfaceInnerPanelBlur:{type:'number',min:0,max:30},
  backgroundAssetId:{type:'asset'},backgroundColor:{type:'color'},backgroundOpacity:{type:'number',min:0,max:1},backgroundBlur:{type:'number',min:0,max:24},
  backgroundBrightness:{type:'number',min:40,max:160},backgroundContrast:{type:'number',min:50,max:170},backgroundSaturation:{type:'number',min:0,max:180},backgroundPosition:{type:'enum',values:['center','top','bottom','left','right']},
  backgroundPositionX:{type:'number',min:0,max:100},backgroundPositionY:{type:'number',min:0,max:100},backgroundScale:{type:'number',min:1,max:4},
  chromeSyncBubbleStyle:{type:'boolean'},chromeMaterial:{type:'enum',values:['original','frosted','glass','clear-glass']},chromeColor:{type:'color'},chromeOpacity:{type:'number',min:.15,max:1},chromeBlur:{type:'number',min:0,max:30},chromeSaturation:{type:'number',min:50,max:200},
  chromeBorderMode:{type:'enum',values:['original','custom','none']},chromeBorderColor:{type:'color'},chromeBorderWidth:{type:'number',min:0,max:4},chromeBorderOpacity:{type:'number',min:0,max:1},chromeShadow:{type:'enum',values:['original','none','soft','lifted','glow']},
  chromeFontFamily:{type:'enum',values:['serif','system','rounded','mono']},chromeTitleColor:{type:'color'},chromeTitleSize:{type:'number',min:12,max:24},chromeTitleWeight:{type:'number',min:300,max:800},chromeIconColor:{type:'color'},chromeIconSize:{type:'number',min:14,max:26},
  bubbleMaterial:{type:'enum',values:['original','frosted','glass','clear-glass']},bubbleBlur:{type:'number',min:0,max:30},bubbleSaturation:{type:'number',min:50,max:200},bubbleGlassHighlight:{type:'number',min:0,max:100},bubbleGlassDepth:{type:'number',min:0,max:100},
  timeSize:{type:'number',min:8,max:18},timeOffset:{type:'number',min:-20,max:20},timeVisible:{type:'boolean'},pageTextColor:{type:'color'},pageTextSize:{type:'number',min:11,max:20},
  fontFamily:{type:'enum',values:['serif','system','rounded','mono']},fontSize:{type:'number',min:11,max:20},fontWeight:{type:'number',min:300,max:700},fontItalic:{type:'boolean'},lineHeight:{type:'number',min:1.2,max:2},letterSpacing:{type:'number',min:-.5,max:4},textShadow:{type:'enum',values:['none','soft','glow']},
  avatarMode:{type:'enum',values:['none','both','peer']},avatarSize:{type:'number',min:22,max:46},avatarGap:{type:'number',min:2,max:20},selfAvatarAssetId:{type:'asset'},peerAvatarAssetId:{type:'asset'},selfAvatarText:{type:'text',max:8},peerAvatarText:{type:'text',max:8},
  selfAvatarPanVersion:{type:'number',min:1,max:2},peerAvatarPanVersion:{type:'number',min:1,max:2},selfAvatarPositionX:{type:'number',min:0,max:100},selfAvatarPositionY:{type:'number',min:0,max:100},selfAvatarScale:{type:'number',min:1,max:4},peerAvatarPositionX:{type:'number',min:0,max:100},peerAvatarPositionY:{type:'number',min:0,max:100},peerAvatarScale:{type:'number',min:1,max:4},
  messageGap:{type:'number',min:0,max:20},groupGap:{type:'number',min:0,max:28},bubbleMaxWidth:{type:'number',min:55,max:96},unifiedBubbleColor:{type:'boolean'},unifiedBubbleStyle:{type:'boolean'},
  selfBubbleColor:{type:'color'},selfBubbleOpacity:{type:'number',min:.15,max:1},selfTextColor:{type:'color'},selfTail:{type:'enum',values:['corner','round','speech']},selfRadius:{type:'number',min:4,max:32},selfPaddingX:{type:'number',min:6,max:26},selfPaddingY:{type:'number',min:4,max:20},selfBorderColor:{type:'color'},selfBorderWidth:{type:'number',min:0,max:4},selfBorderOpacity:{type:'number',min:0,max:1},selfShadow:{type:'enum',values:['none','soft','lifted','glow']},
  peerBubbleColor:{type:'color'},peerBubbleOpacity:{type:'number',min:.15,max:1},peerTextColor:{type:'color'},peerTail:{type:'enum',values:['corner','round','speech']},peerRadius:{type:'number',min:4,max:32},peerPaddingX:{type:'number',min:6,max:26},peerPaddingY:{type:'number',min:4,max:20},peerBorderColor:{type:'color'},peerBorderWidth:{type:'number',min:0,max:4},peerBorderOpacity:{type:'number',min:0,max:1},peerShadow:{type:'enum',values:['none','soft','lifted','glow']}
};
var CHAT_APPEARANCE_CONVERSATION_FIELDS = [
  'backgroundAssetId','backgroundColor','backgroundOpacity','backgroundBlur','backgroundBrightness','backgroundContrast','backgroundSaturation','backgroundPositionX','backgroundPositionY','backgroundScale',
  'avatarMode','avatarSize','avatarGap','selfAvatarAssetId','peerAvatarAssetId','selfAvatarText','peerAvatarText',
  'selfAvatarPanVersion','peerAvatarPanVersion','selfAvatarPositionX','selfAvatarPositionY','selfAvatarScale','peerAvatarPositionX','peerAvatarPositionY','peerAvatarScale'
];
var CHAT_APPEARANCE_GLOBAL_FIELDS = [
  'interfaceBorderEnabled','interfaceBorderColor','interfaceBorderWidth','interfaceBorderOpacity',
  'interfaceBackgroundEnabled','interfaceBackgroundAssetId','interfaceBackgroundColor','interfaceBackgroundScale','interfaceBackgroundPositionX','interfaceBackgroundPositionY','interfaceBackgroundBrightness','interfaceBackgroundContrast','interfaceBackgroundSaturation','interfaceOuterImageOpacity','interfaceOuterImageBlur','interfaceOuterPanelOpacity','interfaceOuterPanelBlur','interfaceInnerImageOpacity','interfaceInnerImageBlur','interfaceInnerPanelOpacity','interfaceInnerPanelBlur',
  'chromeBorderMode','chromeBorderColor','chromeBorderWidth','chromeBorderOpacity','chromeShadow',
  'chromeSyncBubbleStyle','chromeMaterial','chromeColor','chromeOpacity','chromeBlur','chromeSaturation','chromeFontFamily','chromeTitleColor','chromeTitleSize','chromeTitleWeight','chromeIconColor','chromeIconSize','bubbleMaterial','bubbleBlur','bubbleSaturation','bubbleGlassHighlight','bubbleGlassDepth',
  'timeSize','timeOffset','timeVisible','pageTextColor','pageTextSize',
  'fontFamily','fontSize','fontWeight','fontItalic','lineHeight','letterSpacing','textShadow','messageGap','groupGap','bubbleMaxWidth','unifiedBubbleColor','unifiedBubbleStyle',
  'selfBubbleColor','selfBubbleOpacity','selfTextColor','selfTail','selfRadius','selfPaddingX','selfPaddingY','selfBorderColor','selfBorderWidth','selfBorderOpacity','selfShadow',
  'peerBubbleColor','peerBubbleOpacity','peerTextColor','peerTail','peerRadius','peerPaddingX','peerPaddingY','peerBorderColor','peerBorderWidth','peerBorderOpacity','peerShadow'
];
var appearancePanelMode = 'conversation';

var appearancePanelDraft = null;
var appearanceCropState = null;
var appearanceCropPointers = new Map();
var appearanceCropGesture = null;
var CHAT_APPEARANCE_BUBBLE_SIDE_PAIRS = [
  ['selfBubbleColor','peerBubbleColor'],['selfBubbleOpacity','peerBubbleOpacity'],['selfTextColor','peerTextColor'],
  ['selfTail','peerTail'],['selfRadius','peerRadius'],['selfPaddingX','peerPaddingX'],['selfPaddingY','peerPaddingY'],
  ['selfBorderColor','peerBorderColor'],['selfBorderWidth','peerBorderWidth'],['selfBorderOpacity','peerBorderOpacity'],['selfShadow','peerShadow']
];

function syncUnifiedBubbleStyle(config) {
  if(!config)return config;
  CHAT_APPEARANCE_BUBBLE_SIDE_PAIRS.forEach(function(pair){config[pair[1]]=config[pair[0]];});
  config.unifiedBubbleColor=true;
  return config;
}

function syncChromeToBubbleStyle(config, seedMaterialStrength) {
  if(!config)return config;
  config.chromeMaterial=config.bubbleMaterial;
  if(seedMaterialStrength){
    config.chromeColor=config.selfBubbleColor;
    config.chromeOpacity=config.selfBubbleOpacity;
    config.chromeBlur=config.bubbleBlur;
    config.chromeSaturation=config.bubbleSaturation;
  }
  return config;
}

function sanitizeChatAppearance(input, sparse) {
  var source = input && typeof input === 'object' ? input : {};
  if(!Object.prototype.hasOwnProperty.call(source,'unifiedBubbleStyle')&&Object.prototype.hasOwnProperty.call(source,'unifiedBubbleColor'))source=Object.assign({},source,{unifiedBubbleStyle:source.unifiedBubbleColor});
  var result = sparse ? {} : Object.assign({}, CHAT_APPEARANCE_DEFAULTS);
  Object.keys(CHAT_APPEARANCE_SCHEMA).forEach(function(key) {
    if (!Object.prototype.hasOwnProperty.call(source, key)) return;
    var rule = CHAT_APPEARANCE_SCHEMA[key];
    var value = source[key];
    if (rule.type === 'number') {
      value = Number(value);
      if (!Number.isFinite(value)) return;
      result[key] = Math.min(rule.max, Math.max(rule.min, value));
    } else if (rule.type === 'boolean') {
      result[key] = value === true || value === 'true' || value === 1;
    } else if (rule.type === 'enum') {
      if (rule.values.indexOf(String(value)) >= 0) result[key] = String(value);
    } else if (rule.type === 'color') {
      var color = String(value || '').trim().toLowerCase();
      if (/^#[0-9a-f]{6}$/.test(color)) result[key] = color;
    } else if (rule.type === 'asset') {
      var asset = String(value || '').trim();
      if (!asset || /^appearance_[a-z0-9_-]{8,80}$/i.test(asset)) result[key] = asset;
    } else if (rule.type === 'text') {
      result[key] = Array.from(String(value == null ? '' : value).trim()).slice(0, rule.max || 8).join('');
    }
  });
  if(Object.prototype.hasOwnProperty.call(result,'fontItalic'))result.fontItalic=false;
  if(Object.prototype.hasOwnProperty.call(result,'selfBubbleOpacity'))result.peerBubbleOpacity=result.selfBubbleOpacity;
  return result;
}

function pickChatAppearanceFields(config, fields) {
  var clean = sanitizeChatAppearance(config, true);
  var picked = {};
  fields.forEach(function(key) {
    if (Object.prototype.hasOwnProperty.call(clean, key)) picked[key] = clean[key];
  });
  return picked;
}
function appearanceHexToRgba(hex, opacity) {
  var color = /^#[0-9a-f]{6}$/i.test(String(hex || '')) ? String(hex) : '#000000';
  var value = parseInt(color.slice(1), 16);
  return 'rgba(' + ((value >> 16) & 255) + ',' + ((value >> 8) & 255) + ',' + (value & 255) + ',' + Math.min(1,Math.max(0,Number(opacity))) + ')';
}

function appearanceContrastColor(hex) {
  var color=/^#[0-9a-f]{6}$/i.test(String(hex||''))?String(hex):'#000000';var value=parseInt(color.slice(1),16);
  var channels=[(value>>16)&255,(value>>8)&255,value&255].map(function(channel){var normalized=channel/255;return normalized<=.03928?normalized/12.92:Math.pow((normalized+.055)/1.055,2.4);});
  var luminance=.2126*channels[0]+.7152*channels[1]+.0722*channels[2];var darkContrast=(luminance+.05)/.05;var lightContrast=1.05/(luminance+.05);
  return darkContrast>=lightContrast?'#171412':'#ffffff';
}

function appearanceFontStack(value) {
  if (value === 'system') return '-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
  if (value === 'rounded') return 'ui-rounded,"SF Pro Rounded","PingFang SC","Microsoft YaHei",sans-serif';
  if (value === 'mono') return '"DM Mono",ui-monospace,SFMono-Regular,Menlo,monospace';
  return '"Noto Serif SC",serif';
}

function appearanceBubbleShadow(value, color) {
  if (value === 'soft') return '0 1px 2px rgba(0,0,0,.04)';
  if (value === 'lifted') return '0 9px 24px ' + appearanceHexToRgba(color,.22);
  if (value === 'glow') return '0 0 18px ' + appearanceHexToRgba(color,.32);
  return 'none';
}

function appearanceTextShadow(value) {
  if (value === 'soft') return '0 1px 2px rgba(0,0,0,.18)';
  if (value === 'glow') return '0 0 7px currentColor';
  return 'none';
}

var appearanceWallpaperImages = new Map();
var appearanceWallpaperNodes = new Map();
var appearanceWallpaperObserver = typeof ResizeObserver==='function' ? new ResizeObserver(function(){appearanceRefreshWallpapers();}) : null;
function appearanceImageGeometry(width,height,imageWidth,imageHeight,scale,x,y) {
  var ratio=Math.max(width/Math.max(1,imageWidth),height/Math.max(1,imageHeight))*scale;
  var w=imageWidth*ratio,h=imageHeight*ratio;
  return {width:w,height:h,left:(width-w)*x/100,top:(height-h)*y/100};
}
function appearanceRefreshWallpapers() {
  appearanceWallpaperNodes.forEach(function(state,node){

    var expectedSurface=node;
    if(state.surface!==expectedSurface){state.surface=expectedSurface;state.height=0;if(appearanceWallpaperObserver)appearanceWallpaperObserver.observe(expectedSurface);}
    var rect=state.surface.getBoundingClientRect();if(!rect.width||!rect.height)return;
    var focused=document.activeElement===document.getElementById('input');
    var locked=!state.preview&&focused;
    if(!state.height||Math.abs(rect.width-state.width)>1||!locked){state.height=rect.height;state.width=rect.width;}
    node.style.setProperty('--chat-wallpaper-height',state.height+'px');
    if(!state.image||!state.image.naturalWidth)return;
    var c=state.config,g=appearanceImageGeometry(state.width,state.height,state.image.naturalWidth,state.image.naturalHeight,c.backgroundScale,c.backgroundPositionX,c.backgroundPositionY);
    if(state.preview){
      var live=appearanceWallpaperNodes.get(document.querySelector('#room'));
      var w=live&&live.width||window.innerWidth,h=live&&live.height||window.innerHeight;
      var crop=appearanceImageGeometry(w,h,state.image.naturalWidth,state.image.naturalHeight,c.backgroundScale,c.backgroundPositionX,c.backgroundPositionY);
      var fit=Math.max(state.width/w,state.height/h);
      // A short preview shows the top of the current chat crop, not its middle.
      g={width:crop.width*fit,height:crop.height*fit,left:crop.left*fit+(state.width-w*fit)/2,top:crop.top*fit};
      node.style.setProperty('--chat-preview-wallpaper-position',g.left+'px '+g.top+'px');
    }else{
      node.style.setProperty('--room-position',g.left+'px '+g.top+'px');
    }
    node.style.setProperty('--chat-wallpaper-size',g.width+'px '+g.height+'px');
  });
}
function appearancePrepareWallpaper(node,config,url,preview,preparedImage) {
  var surface=node;
  var state=appearanceWallpaperNodes.get(node)||{surface:surface,preview:preview};
  state.config=config;state.url=url;state.image=null;appearanceWallpaperNodes.set(node,state);
  if(appearanceWallpaperObserver)appearanceWallpaperObserver.observe(surface);
  if(url){
    var image=preparedImage||appearanceWallpaperImages.get(url);
    if(!image){image=new Image();if(!url.startsWith('data:image/png;base64,'))appearanceWallpaperImages.set(url,image);image.onload=appearanceRefreshWallpapers;image.src=url;}
    state.image=image;
  }
  appearanceRefreshWallpapers();
}

// Render adjusted wallpaper pixels once per configuration.
var appearanceWallpaperRenderCache=new Map();
async function appearanceRenderWallpaper(config,url,stillWanted) {
  if(!url)return null;
  var c=sanitizeChatAppearance(config,false);
  var settings={color:c.backgroundColor,opacity:c.backgroundOpacity,brightness:c.backgroundBrightness,contrast:c.backgroundContrast,saturation:c.backgroundSaturation};
  var key=JSON.stringify([url,settings]);
  var wanted=typeof stillWanted==='function'?stillWanted:function(){return true;};
  if(appearanceWallpaperRenderCache.has(key)){var cached=appearanceWallpaperRenderCache.get(key);if(!cached.finished)cached.wants.push(wanted);return cached;}
  var wants=[wanted];
  var job=(async function(){
    var image=new Image();image.src=url;try{await image.decode();}catch(_){throw new Error('wallpaper_decode_failed');}
    if(!wants.some(function(test){return test();}))return null;
    var canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
    // Existing imported backgrounds are at most 2048px. Bound legacy/custom
    // resources too; this is an in-memory derivative, never a stored replacement.
    var fit=Math.min(1,2048/Math.max(canvas.width,canvas.height));
    canvas.width=Math.max(1,Math.round(canvas.width*fit));canvas.height=Math.max(1,Math.round(canvas.height*fit));
    var context=canvas.getContext('2d',{colorSpace:'srgb'});
    context.drawImage(image,0,0,canvas.width,canvas.height);
    var frame=context.getImageData(0,0,canvas.width,canvas.height),pixels=frame.data;
    var hex=parseInt(c.backgroundColor.slice(1),16),base=[(hex>>16)&255,(hex>>8)&255,hex&255];
    var brightness=c.backgroundBrightness/100,contrast=c.backgroundContrast/100,saturation=c.backgroundSaturation/100,opacity=c.backgroundOpacity;
    var peak=0,red,green,blue;
    function color(i){
      var r=(pixels[i]*brightness-127.5)*contrast+127.5,g=(pixels[i+1]*brightness-127.5)*contrast+127.5,b=(pixels[i+2]*brightness-127.5)*contrast+127.5;
      var l=.213*r+.715*g+.072*b,a=pixels[i+3]/255*opacity;
      red=(l+(r-l)*saturation)*a+base[0]*(1-a);green=(l+(g-l)*saturation)*a+base[1]*(1-a);blue=(l+(b-l)*saturation)*a+base[2]*(1-a);
    }
    var chunk=1048576;
    for(var start=0;start<pixels.length;start+=chunk){
      if(!wants.some(function(test){return test();}))return null;
      for(var i=start,end=Math.min(start+chunk,pixels.length);i<end;i+=4){color(i);peak=Math.max(peak,red,green,blue);}
      await new Promise(function(resolve){setTimeout(resolve,0);});
    }
    // A single exposure scale preserves channel ratios and the wallpaper's
    // contrast instead of clipping every over-white pixel to the same white.
    // In-range colors take the identity path (no hidden adjustment of settings).
    var scale=peak>255?255/peak:1;
    for(var start=0;start<pixels.length;start+=chunk){
      if(!wants.some(function(test){return test();}))return null;
      for(var i=start,end=Math.min(start+chunk,pixels.length);i<end;i+=4){color(i);pixels[i]=red*scale;pixels[i+1]=green*scale;pixels[i+2]=blue*scale;pixels[i+3]=255;}
      await new Promise(function(resolve){setTimeout(resolve,0);});
    }
    context.putImageData(frame,0,0);
    var blob=await appearanceCanvasBlob(canvas,'image/png',1);
    if(!wants.some(function(test){return test();}))return null;
    var painted=await new Promise(function(resolve,reject){var reader=new FileReader();reader.onload=function(){resolve(String(reader.result));};reader.onerror=function(){reject(new Error('wallpaper_encode_failed'));};reader.readAsDataURL(blob);});
    var ready=new Image();ready.src=painted;await ready.decode();
    if(!wants.some(function(test){return test();}))return null;
    return {url:painted,image:ready,width:canvas.width,height:canvas.height,peak:peak,scale:scale,settings:settings};
  })();
  job.wants=wants;
  appearanceWallpaperRenderCache.set(key,job);
  job.then(function(entry){job.finished=true;job.wants=[];if(!entry&&appearanceWallpaperRenderCache.get(key)===job)appearanceWallpaperRenderCache.delete(key);},function(){job.finished=true;job.wants=[];if(appearanceWallpaperRenderCache.get(key)===job)appearanceWallpaperRenderCache.delete(key);});
  // Data URLs are immutable and self-contained: captures and iframe cards keep
  // working after cache eviction, without object-URL revocation races.
  while(appearanceWallpaperRenderCache.size>4){
    var oldest=appearanceWallpaperRenderCache.keys().next().value,old=appearanceWallpaperRenderCache.get(oldest);
    appearanceWallpaperRenderCache.delete(oldest);
    old.then(function(entry){if(entry&&!Array.from(appearanceWallpaperNodes.values()).some(function(state){return state.url===entry.url;}))appearanceWallpaperImages.delete(entry.url);},function(){});
  }
  return job;
}

function appearanceSetStyleTokens(node, config, urls, isPreview) {
  if (!node) return;
  var c = sanitizeChatAppearance(config, false);
  if(c.unifiedBubbleStyle)syncUnifiedBubbleStyle(c);
  if(c.chromeSyncBubbleStyle)syncChromeToBubbleStyle(c,false);
  var set = function(name, value) { node.style.setProperty(name, value); };
  set('--chat-canvas-color',c.backgroundColor);
  var rendered=urls&&urls.wallpaper,failed=urls&&urls.wallpaperError,background=failed?'':rendered?rendered.url:urls&&urls.background;
  set('--chat-canvas-image',background ? 'url("' + background.replace(/"/g,'%22') + '")' : 'none');
  if (isPreview) set('--preview-bg',background ? 'url("' + background.replace(/"/g,'%22') + '")' : 'none');
  node.setAttribute('data-wallpaper-renderer',failed?'unavailable':rendered?'sdr-wallpaper-v1':'none');
  if(rendered)node.setAttribute('data-wallpaper-color-state',JSON.stringify({peak:rendered.peak,scale:rendered.scale,requested:rendered.settings}));else node.removeAttribute('data-wallpaper-color-state');
  set('--chat-canvas-opacity',String(rendered?1:c.backgroundOpacity));
  set('--chat-canvas-blur',c.backgroundBlur+'px');
  set('--chat-canvas-brightness',(rendered?100:c.backgroundBrightness)+'%');
  set('--chat-canvas-contrast',(rendered?100:c.backgroundContrast)+'%');
  set('--chat-canvas-saturation',(rendered?100:c.backgroundSaturation)+'%');
  set('--chat-canvas-position',c.backgroundPositionX+'% '+c.backgroundPositionY+'%');
  set('--chat-canvas-scale',String(c.backgroundScale));
  appearancePrepareWallpaper(node,c,background,isPreview,rendered&&rendered.image);
  set('--chat-chrome-bg',appearanceHexToRgba(c.chromeColor,c.chromeOpacity));
  set('--chat-chrome-blur',c.chromeBlur*.25+'px');
  set('--chat-chrome-saturation',c.chromeSaturation+'%');
  set('--chat-chrome-backdrop',c.chromeOpacity===1||(c.chromeBlur===0&&c.chromeSaturation===100)?'none':'blur(var(--chat-chrome-blur)) saturate(var(--chat-chrome-saturation))');
  node.setAttribute('data-chrome-border',c.chromeBorderMode);
  node.setAttribute('data-chrome-shadow',c.chromeShadow);
  set('--chat-chrome-border',appearanceHexToRgba(c.chromeBorderColor,c.chromeBorderOpacity));
  set('--chat-chrome-border-width',c.chromeBorderWidth+'px');
  set('--chat-chrome-shadow',appearanceBubbleShadow(c.chromeShadow,c.chromeShadow==='glow'?c.chromeBorderColor:'#2a2520'));
  set('--chat-chrome-text',c.chromeTitleColor);
  set('--chat-chrome-font-family',appearanceFontStack(c.fontFamily));
  set('--chat-chrome-title-size',c.chromeTitleSize+'px');
  set('--chat-chrome-title-weight',String(c.chromeTitleWeight));
  set('--chat-chrome-secondary',c.chromeTitleColor);
  set('--chat-chrome-icon',c.chromeIconColor);
  set('--chat-chrome-icon-contrast',appearanceContrastColor(c.chromeIconColor));
  set('--chat-chrome-icon-size',c.chromeIconSize+'px');
  set('--chat-time-color',c.pageTextColor);set('--chat-time-size',c.timeSize+'px');set('--chat-time-offset',c.timeOffset+'px');
  node.setAttribute('data-time-visible',String(c.timeVisible));
  set('--chat-font-family',appearanceFontStack(c.fontFamily));
  set('--chat-font-size',c.fontSize+'px');
  set('--chat-font-weight',String(c.fontWeight));
  set('--chat-font-style','normal');
  set('--chat-line-height',String(c.lineHeight));
  set('--chat-letter-spacing',c.letterSpacing+'px');
  set('--chat-text-shadow',appearanceTextShadow(c.textShadow));
  set('--chat-message-gap',c.messageGap+'px');
  set('--chat-group-gap',c.groupGap+'px');
  set('--chat-bubble-max-width',c.bubbleMaxWidth+'%');
  set('--chat-avatar-size',c.avatarSize+'px');
  set('--chat-avatar-gap',c.avatarGap+'px');
  set('--chat-bubble-blur',c.bubbleBlur*.25+'px');
  set('--chat-bubble-saturation',c.bubbleSaturation+'%');
  var backdrop='blur(var(--chat-bubble-blur)) saturate(var(--chat-bubble-saturation))';
  var neutralBackdrop=c.bubbleBlur===0&&c.bubbleSaturation===100;
  set('--chat-self-backdrop',c.selfBubbleOpacity===1||neutralBackdrop?'none':backdrop);
  set('--chat-peer-backdrop',c.peerBubbleOpacity===1||neutralBackdrop?'none':backdrop);
  set('--chat-glass-highlight',String(c.bubbleGlassHighlight/100));set('--chat-glass-depth',String(c.bubbleGlassDepth/100));
  set('--chat-self-bg',appearanceHexToRgba(c.selfBubbleColor,c.selfBubbleOpacity));
  set('--chat-self-solid-bg',c.selfBubbleColor);
  set('--chat-self-text',c.selfTextColor);
  set('--chat-self-border',appearanceHexToRgba(c.selfBorderColor,c.selfBorderOpacity));
  set('--chat-self-border-width',c.selfBorderWidth+'px');
  set('--chat-self-radius',c.selfRadius+'px');
  set('--chat-self-tail-radius',c.selfTail==='corner'?'4px':c.selfRadius+'px');
  set('--chat-self-padding-x',c.selfPaddingX+'px');
  set('--chat-self-padding-y',c.selfPaddingY+'px');
  set('--chat-self-shadow',appearanceBubbleShadow(c.selfShadow,c.selfBubbleColor));
  var peerBubbleColor=c.unifiedBubbleColor||c.unifiedBubbleStyle?c.selfBubbleColor:c.peerBubbleColor;
  set('--chat-peer-bg',appearanceHexToRgba(peerBubbleColor,c.peerBubbleOpacity));
  set('--chat-peer-solid-bg',peerBubbleColor);
  set('--chat-peer-text',c.peerTextColor);
  set('--chat-peer-border',appearanceHexToRgba(c.peerBorderColor,c.peerBorderOpacity));
  set('--chat-peer-border-width',c.peerBorderWidth+'px');
  set('--chat-peer-radius',c.peerRadius+'px');
  set('--chat-peer-tail-radius',c.peerTail==='corner'?'4px':c.peerRadius+'px');
  set('--chat-peer-padding-x',c.peerPaddingX+'px');
  set('--chat-peer-padding-y',c.peerPaddingY+'px');
  set('--chat-peer-shadow',appearanceBubbleShadow(c.peerShadow,peerBubbleColor));
  node.setAttribute(isPreview?'data-avatar-mode':'data-chat-avatar-mode',c.avatarMode);
  node.setAttribute('data-bubble-material',c.bubbleMaterial);
  node.setAttribute('data-chrome-material',c.chromeMaterial);
  node.setAttribute('data-chrome-sync-bubble',c.chromeSyncBubbleStyle?'true':'false');
  node.setAttribute('data-self-tail',c.selfTail);
  node.setAttribute('data-peer-tail',c.peerTail);
  if (isPreview) node.style.backgroundColor=c.backgroundColor;
}

function appearanceGetAssetUrl(id){return sourceURL(id,draftImages.get(id));}
async function appearanceResolveUrls(config,stillWanted) {
  var values = await Promise.all([
    appearanceGetAssetUrl(config.backgroundAssetId),appearanceGetAssetUrl(config.selfAvatarAssetId),appearanceGetAssetUrl(config.peerAvatarAssetId),appearanceGetAssetUrl(config.interfaceBackgroundAssetId)
  ]);
  var wallpaper=null,wallpaperError=false;
  try{wallpaper=values[0]?await appearanceRenderWallpaper(config,values[0],stillWanted):null;}catch(_){wallpaperError=true;}
  return {background:values[0],wallpaper:wallpaper,wallpaperError:wallpaperError,self:values[1],peer:values[2],interfaceBackground:values[3]};
}

function appearanceSetAvatarNode(node, url, textValue, framing) {
  if (!node) return;
  node.textContent='';
  var content=node;
  if(node.classList.contains('conversation-avatar')){content=document.createElement('span');content.className='conversation-avatar-content';node.appendChild(content);}
  if (url) {
    var image=document.createElement('img');image.className='appearance-avatar-image';image.alt='';image.src=url;
    image.style.objectPosition='50% 50%';image.style.transform=appearanceFramingTransform(framing);image.style.transformOrigin='center center';content.appendChild(image);
  } else content.textContent=textValue || '👤';
}

function appearanceFramingTransform(framing) {
  var scale=appearanceClamp(framing&&framing.scale,1,4)||1;
  var x=appearanceClamp(framing&&framing.x==null?50:framing.x,0,100);
  var y=appearanceClamp(framing&&framing.y==null?50:framing.y,0,100);
  var travel=framing&&framing.panVersion===2?1:(scale-1)/scale;
  return 'translate('+((50-x)*travel)+'%,'+((50-y)*travel)+'%) scale('+scale+')';
}

function appearanceAvatarFraming(config, role) {
  var prefix=role==='self'?'selfAvatar':'peerAvatar';
  return {x:config[prefix+'PositionX'],y:config[prefix+'PositionY'],scale:config[prefix+'Scale'],panVersion:config[prefix+'PanVersion']};
}

function renderAppearancePreview(config,urls) {
  var preview=document.getElementById('appearance-preview');if(!preview)return;
  var c=sanitizeChatAppearance(config,false);appearanceSetStyleTokens(preview,c,urls,true);
  const cfg={avatar:faceText(editingChat,'peer')};
  appearanceSetAvatarNode(preview.querySelector('[data-preview-avatar="self"]'),urls&&urls.self,c.selfAvatarText||'我',appearanceAvatarFraming(c,'self'));
  appearanceSetAvatarNode(preview.querySelector('[data-preview-avatar="peer"]'),urls&&urls.peer,c.peerAvatarText||cfg.avatar,appearanceAvatarFraming(c,'peer'));
  appearanceSetAvatarNode(preview.querySelector('[data-preview-header-avatar="self"]'),urls&&urls.self,c.selfAvatarText||'我',appearanceAvatarFraming(c,'self'));
  appearanceSetAvatarNode(preview.querySelector('[data-preview-header-avatar="peer"]'),urls&&urls.peer,c.peerAvatarText||cfg.avatar,appearanceAvatarFraming(c,'peer'));
}
function appearanceOutputText(field,value) {
  if(['bubbleBlur','chromeBlur'].includes(field))return Number(value)*.25+'px';
  if(/Opacity$/.test(field))return Math.round(Number(value)*100)+'%';
  if(/Brightness$|Contrast$|Saturation$|MaxWidth$|GlassHighlight$|GlassDepth$/.test(field))return Number(value)+'%';
  if(/Blur$|Size$|Gap$|Radius$|Padding[XY]$|BorderWidth$|Offset$|letterSpacing/i.test(field))return Number(value)+'px';
  return String(value);
}

function syncAppearancePanelControls() {
  if(!appearancePanelDraft)return;
  if(appearancePanelDraft.chromeSyncBubbleStyle)syncChromeToBubbleStyle(appearancePanelDraft,false);
  document.querySelectorAll('#chat-appearance-overlay [data-appearance-field]').forEach(function(input){
    var field=input.getAttribute('data-appearance-field');var value=appearancePanelDraft[field];
    if(input.type==='checkbox')input.checked=!!value;else input.value=value==null?'':String(input.hasAttribute('data-transparency')?Math.round((1-value)*100):value);
  });
  document.querySelectorAll('#chat-appearance-overlay [data-appearance-output]').forEach(function(output){
    var field=output.getAttribute('data-appearance-output');output.textContent=output.hasAttribute('data-transparency')?Math.round((1-appearancePanelDraft[field])*100)+'%':appearanceOutputText(field,appearancePanelDraft[field]);
  });
  document.querySelectorAll('[data-appearance-glass-only]').forEach(function(el){el.hidden=appearancePanelDraft.bubbleMaterial!=='glass';});
  var linked=!!appearancePanelDraft.unifiedBubbleStyle;
  var peerCard=document.querySelector('[data-bubble-side="peer"]');
  if(peerCard){peerCard.classList.toggle('is-linked',linked);peerCard.setAttribute('aria-disabled',linked?'true':'false');}
  document.querySelectorAll('[data-bubble-side="peer"] [data-appearance-field],[data-appearance-peer-opacity] [data-appearance-field]').forEach(function(input){input.disabled=linked;});
  var peerStatus=document.getElementById('appearance-peer-style-status');if(peerStatus)peerStatus.textContent=linked?'已跟随我方':'可单独设置';
  var chromeLinked=!!appearancePanelDraft.chromeSyncBubbleStyle;
  var chromeIndependent=document.querySelector('[data-chrome-independent]');
  if(chromeIndependent)chromeIndependent.classList.toggle('is-linked',chromeLinked);
  var chromeMaterialInput=document.getElementById('appearance-chrome-material');if(chromeMaterialInput)chromeMaterialInput.disabled=chromeLinked;
  var chromeStatus=document.getElementById('appearance-chrome-sync-status');if(chromeStatus)chromeStatus.textContent=chromeLinked?'已继承我方气泡，可继续微调':'标题栏样式独立设置';
  document.getElementById('appearance-interface-position-button').disabled=!appearancePanelDraft.interfaceBackgroundAssetId;
  var positionButton=document.getElementById('appearance-background-position-button');
  if(positionButton){
    positionButton.disabled=!appearancePanelDraft.backgroundAssetId;
    var summary=document.getElementById('appearance-background-position-summary');
    if(summary)summary.textContent=appearancePanelDraft.backgroundAssetId?Math.round(appearancePanelDraft.backgroundScale*100)+'% · 已定位':'先选择一张背景图';
  }
  document.querySelectorAll('[data-appearance-crop-field]').forEach(function(button){button.disabled=!appearancePanelDraft[button.getAttribute('data-appearance-crop-field')];});
  syncAppearanceSelectTriggers();
  syncAppearanceColorTriggers();
  syncIcons();
}

function applyAppearanceMaterialPreset(field,value) {
  if(field==='bubbleMaterial'){
    if(value==='original')Object.assign(appearancePanelDraft,{bubbleBlur:0,bubbleSaturation:100,selfBubbleOpacity:1,peerBubbleOpacity:1});
    if(value==='frosted')Object.assign(appearancePanelDraft,{bubbleBlur:12,bubbleSaturation:135,selfBubbleOpacity:.82,peerBubbleOpacity:.82});
    if(value==='clear-glass')Object.assign(appearancePanelDraft,{bubbleBlur:1,bubbleSaturation:110,selfBubbleOpacity:.18,peerBubbleOpacity:.18});
    if(value==='glass')Object.assign(appearancePanelDraft,{bubbleBlur:2,bubbleSaturation:125,bubbleGlassHighlight:75,bubbleGlassDepth:70,selfBubbleOpacity:.22,peerBubbleOpacity:.22,selfBorderWidth:1,selfBorderOpacity:.46,peerBorderWidth:1,peerBorderOpacity:.46});
  }
  if(field==='chromeMaterial'){
    if(value==='original')Object.assign(appearancePanelDraft,{chromeBlur:0,chromeOpacity:1,chromeSaturation:100});
    if(value==='frosted')Object.assign(appearancePanelDraft,{chromeBlur:12,chromeOpacity:.82,chromeSaturation:135});
    if(value==='clear-glass')Object.assign(appearancePanelDraft,{chromeBlur:1,chromeOpacity:.18,chromeSaturation:110});
    if(value==='glass')Object.assign(appearancePanelDraft,{chromeBlur:9,chromeOpacity:.38,chromeSaturation:150});
  }
}
var appearanceFocusSession=null;
function appearanceBeginFocusSession(opener){
  if(!appearanceFocusSession)appearanceFocusSession={opener:opener||document.activeElement,changed:new Map(),subOpeners:new Map(),closing:false};
}
function appearanceRestoreInert(){
  if(!appearanceFocusSession)return;
  appearanceFocusSession.changed.forEach(function(value,node){node.inert=value;});appearanceFocusSession.changed.clear();
}
function appearanceFocusScope(){
  var overlay=document.getElementById('chat-appearance-overlay');
  return overlay.querySelector('.preset-save-dialog[open]')||overlay.querySelector('.appearance-presets.open,.appearance-color-sheet.open,.appearance-choice-sheet.open,.appearance-cropper.open')||overlay;
}
function appearanceFocusables(scope){
  return Array.from(scope.querySelectorAll('button,input,select,textarea,a[href],[tabindex],summary')).filter(function(node){
    return node.tabIndex>=0&&!node.disabled&&!node.closest('[inert]')&&node.getClientRects().length&&getComputedStyle(node).visibility!=='hidden';
  });
}
function appearanceCanRestoreFocus(node){
  if(!node||!node.isConnected||node.closest('[inert],[aria-hidden="true"],.chat-drawer:not(.open)')||!node.getClientRects().length)return false;
  var rect=node.getBoundingClientRect();return getComputedStyle(node).visibility!=='hidden'&&rect.right>0&&rect.bottom>0&&rect.left<innerWidth&&rect.top<innerHeight;
}
function appearanceFocusNode(node){if(node)node.focus({preventScroll:true});}
function appearanceSyncFocusScope(focus){
  if(!appearanceFocusSession||appearanceFocusSession.closing)return;
  var scope=appearanceFocusScope();appearanceRestoreInert();
  for(var node=scope;node&&node!==document.body;node=node.parentElement){
    if(!node.parentElement)break;
    Array.from(node.parentElement.children).forEach(function(sibling){
      if(sibling===node||['SCRIPT','STYLE','LINK'].includes(sibling.tagName))return;
      appearanceFocusSession.changed.set(sibling,sibling.inert);sibling.inert=true;
    });
  }
  if(focus)appearanceFocusNode(scope);
}
function appearanceOpenSubFocus(scope){
  if(!appearanceFocusSession)return;
  appearanceFocusSession.subOpeners.set(scope,document.activeElement);appearanceSyncFocusScope(true);
}
function appearanceCloseSubFocus(scope){
  if(!appearanceFocusSession||appearanceFocusSession.closing)return;
  var opener=appearanceFocusSession.subOpeners.get(scope);appearanceFocusSession.subOpeners.delete(scope);
  appearanceSyncFocusScope(false);var active=appearanceFocusScope();
  appearanceFocusNode(opener&&active.contains(opener)&&appearanceCanRestoreFocus(opener)?opener:active);
}
function appearanceEndFocusSession(){
  if(!appearanceFocusSession)return;var opener=appearanceFocusSession.opener;appearanceRestoreInert();appearanceFocusSession=null;
  if(appearanceCanRestoreFocus(opener))appearanceFocusNode(opener);
  else{
    var fallback=$('menu');
    if(fallback&&fallback.getClientRects().length)appearanceFocusNode(fallback);
  }
}
document.addEventListener('focusin',function(event){
  var overlay=document.getElementById('chat-appearance-overlay');
  if(!appearanceFocusSession||appearanceFocusSession.closing||!overlay.classList.contains('open')||overlay.inert)return;
  var scope=appearanceFocusScope();if(!scope.contains(event.target))appearanceFocusNode(appearanceFocusables(scope)[0]||scope);
});
document.addEventListener('keydown',function(event){
  var overlay=document.getElementById('chat-appearance-overlay');if(!appearanceFocusSession||!overlay.classList.contains('open'))return;
  if(event.key!=='Tab'&&event.key!=='Escape')return;
  if(overlay.inert||document.getElementById('appearance-save').disabled){event.preventDefault();event.stopImmediatePropagation();return;}
  var scope=appearanceFocusScope();
  if(event.key==='Escape'){
    event.preventDefault();event.stopImmediatePropagation();
    if(scope.classList.contains('preset-save-dialog'))scope.querySelector('[data-save-cancel]').click();else if(scope.id==='appearance-presets')closePresets();else if(scope.id==='appearance-color-sheet')closeAppearanceColorSheet(false);
    else if(scope.id==='appearance-choice-sheet')closeAppearanceChoiceSheet();
    else if(scope.id==='appearance-background-cropper')closeBackgroundCropper(false);
    else void closeChatAppearance(true);
    return;
  }
  var nodes=appearanceFocusables(scope),index=nodes.indexOf(document.activeElement);
  if(!nodes.length||index<0||(event.shiftKey?index===0:index===nodes.length-1)){
    event.preventDefault();appearanceFocusNode(nodes.length?nodes[event.shiftKey?nodes.length-1:0]:scope);
  }
},true);

function setAppearanceSaveError(error) {
  var feedback=document.getElementById('appearance-save-feedback');
  var message=error?(error.code==='wallpaper_render_failed'?'背景图片无法处理，请重新选择图片，原设置已保留。':error.name==='QuotaExceededError'?'本机存储空间不足，外观未保存。草稿已保留，释放空间后可重试。':'外观未能保存。草稿已保留，请重试，若仍失败，请检查浏览器存储权限。'):'';
  feedback.textContent=message;feedback.hidden=!message;
  document.getElementById('chat-appearance-overlay').classList.toggle('has-save-error',!!message);
}
function loadAppearanceImageElement(file) {
  return new Promise(function(resolve,reject){
    var url=URL.createObjectURL(file);var image=new Image();
    image.onload=function(){URL.revokeObjectURL(url);resolve(image);};image.onerror=function(){URL.revokeObjectURL(url);reject(new Error('image_decode_failed'));};image.src=url;
  });
}

function appearanceCanvasBlob(canvas,type,quality) {
  return new Promise(function(resolve,reject){canvas.toBlob(function(blob){blob?resolve(blob):reject(new Error('image_encode_failed'));},type,quality);});
}

async function processAppearanceImage(file,kind) {
  if(!file||!/^image\/(jpeg|png|webp)$/i.test(file.type)||file.size>15*1024*1024)throw new Error('invalid_image');
  var image=await loadAppearanceImageElement(file);var maxSide=kind==='background'?2048:512;
  var scale=Math.min(1,maxSide/Math.max(image.naturalWidth,image.naturalHeight));
  var canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  var ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  if(kind==='background'){ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);}
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  var outputType=kind==='background'?'image/jpeg':'image/png';var blob=await appearanceCanvasBlob(canvas,outputType,kind==='background'?.88:1);
  if(blob.size>5*1024*1024)throw new Error('image_too_large');
  return {blob:blob,width:canvas.width,height:canvas.height,type:outputType};
}

function appearanceClamp(value,min,max){return Math.min(max,Math.max(min,Number(value)||0));}

function updateBackgroundCropper() {
  if(!appearanceCropState)return;
  var image=document.getElementById('appearance-cropper-image');
  if(image){
    if(appearanceCropState.kind==='avatar'){
      image.style.cssText='';image.style.objectPosition='50% 50%';image.style.transform=appearanceFramingTransform(appearanceCropState);
    }else{
      var frame=document.getElementById('appearance-cropper-frame'),rect=frame.getBoundingClientRect();
      var g=appearanceImageGeometry(rect.width,rect.height,image.naturalWidth||rect.width,image.naturalHeight||rect.height,appearanceCropState.scale,appearanceCropState.x,appearanceCropState.y);
      image.style.cssText='position:absolute;max-width:none;width:'+g.width+'px;height:'+g.height+'px;left:'+g.left+'px;top:'+g.top+'px;transform:none;';
    }
  }
  var zoom=document.getElementById('appearance-cropper-zoom');if(zoom)zoom.value=String(appearanceCropState.scale);
  var output=document.getElementById('appearance-cropper-zoom-output');if(output)output.textContent=Math.round(appearanceCropState.scale*100)+'%';
}

async function openAppearanceImageCropper(kind, assetField) {
  if(!appearancePanelDraft||!appearancePanelDraft[assetField]){showChatToast(kind==='background'?'请先选择一张背景图片':'请先选择一张头像图片');return;}
  var url=await appearanceGetAssetUrl(appearancePanelDraft[assetField]);
  if(!url){showChatToast('图片已失效，请重新选择');return;}
  var prefix=assetField==='interfaceBackgroundAssetId'?'interfaceBackground':kind==='background'?'background':assetField==='selfAvatarAssetId'?'selfAvatar':'peerAvatar';
  appearanceCropState={
    kind:kind,prefix:prefix,panVersion:appearancePanelDraft[prefix+'PanVersion']===2?2:1,
    scale:appearanceClamp(appearancePanelDraft[prefix+'Scale'],1,4),
    x:appearanceClamp(appearancePanelDraft[prefix+'PositionX'],0,100),
    y:appearanceClamp(appearancePanelDraft[prefix+'PositionY'],0,100)
  };
  appearanceCropPointers.clear();appearanceCropGesture=null;
  var image=document.getElementById('appearance-cropper-image');image.onload=updateBackgroundCropper;image.src=url;
  var frame=document.getElementById('appearance-cropper-frame');frame.setAttribute('data-kind',kind);
  document.getElementById('appearance-cropper-title').textContent=assetField==='interfaceBackgroundAssetId'?'调整界面背景':kind==='background'?'调整背景':assetField==='selfAvatarAssetId'?'调整我的头像':'调整对方头像';
  document.getElementById('appearance-cropper-scope').textContent=assetField==='interfaceBackgroundAssetId'?'界面可视范围':kind==='background'?'聊天可视范围':'圆形头像范围';
  document.getElementById('appearance-cropper-hint').textContent=kind==='background'?'拖动调整位置 · 双指或滑杆缩放':'移动头像位置 · 双指或滑杆缩放';
  var cropper=document.getElementById('appearance-background-cropper');cropper.classList.add('open');cropper.setAttribute('aria-hidden','false');appearanceOpenSubFocus(cropper);
  frame.style.width='';frame.style.height='';frame.style.aspectRatio='';
  if(kind==='background'){
    var rect=document.getElementById('room').getBoundingClientRect();
    var state=appearanceWallpaperNodes.get(document.querySelector('#room'));
    var ratio=assetField==='interfaceBackgroundAssetId'?window.innerWidth/window.innerHeight:rect.width/((state&&state.height)||rect.height||650);
    var stage=frame.parentElement.getBoundingClientRect();var h=Math.min(stage.height-20,(stage.width-32)/ratio,620);
    frame.style.width=h*ratio+'px';frame.style.height=h+'px';frame.style.aspectRatio=String(ratio);
  }
  updateBackgroundCropper();
}

function openBackgroundCropper(){return openAppearanceImageCropper('background','backgroundAssetId');}
function openAvatarCropper(assetField){return openAppearanceImageCropper('avatar',assetField);}

function closeBackgroundCropper(commit) {
  var cropper=document.getElementById('appearance-background-cropper');
  if(commit&&appearancePanelDraft&&appearanceCropState){
    if(appearanceCropState.kind==='avatar')appearancePanelDraft[appearanceCropState.prefix+'PanVersion']=appearanceCropState.panVersion;
    appearancePanelDraft[appearanceCropState.prefix+'Scale']=appearanceCropState.scale;
    appearancePanelDraft[appearanceCropState.prefix+'PositionX']=appearanceCropState.x;
    appearancePanelDraft[appearanceCropState.prefix+'PositionY']=appearanceCropState.y;
    syncAppearancePanelControls();applyAppearanceDraft();
  }
  appearanceCropPointers.clear();appearanceCropGesture=null;appearanceCropState=null;
  cropper.classList.remove('open');cropper.setAttribute('aria-hidden','true');appearanceCloseSubFocus(cropper);
}

function backgroundCropperPointerDown(event) {
  if(!appearanceCropState)return;
  var frame=event.currentTarget;event.preventDefault();frame.setPointerCapture(event.pointerId);
  appearanceCropPointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(appearanceCropPointers.size===1){
    if(appearanceCropState.kind==='avatar'&&appearanceCropState.panVersion!==2){
      var travel=(appearanceCropState.scale-1)/appearanceCropState.scale;
      appearanceCropState.x=50-(50-appearanceCropState.x)*travel;
      appearanceCropState.y=50-(50-appearanceCropState.y)*travel;
      appearanceCropState.panVersion=2;
    }
    appearanceCropGesture={type:'pan',id:event.pointerId,startX:event.clientX,startY:event.clientY,startPositionX:appearanceCropState.x,startPositionY:appearanceCropState.y};
  }else if(appearanceCropPointers.size===2){
    var points=Array.from(appearanceCropPointers.values());
    appearanceCropGesture={type:'pinch',distance:Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y),startScale:appearanceCropState.scale};
  }
}

function backgroundCropperPointerMove(event) {
  if(!appearanceCropState||!appearanceCropPointers.has(event.pointerId))return;
  event.preventDefault();appearanceCropPointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(appearanceCropPointers.size>=2){
    var points=Array.from(appearanceCropPointers.values());var distance=Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y);
    if(!appearanceCropGesture||appearanceCropGesture.type!=='pinch')appearanceCropGesture={type:'pinch',distance:distance,startScale:appearanceCropState.scale};
    appearanceCropState.scale=appearanceClamp(appearanceCropGesture.startScale*(distance/Math.max(1,appearanceCropGesture.distance)),1,4);
  }else if(appearanceCropGesture&&appearanceCropGesture.type==='pan'&&appearanceCropGesture.id===event.pointerId){
    var rect=event.currentTarget.getBoundingClientRect();
    if(appearanceCropState.kind==='background'){
      var image=document.getElementById('appearance-cropper-image');
      var g=appearanceImageGeometry(rect.width,rect.height,image.naturalWidth||rect.width,image.naturalHeight||rect.height,appearanceCropState.scale,50,50);
      appearanceCropState.x=g.width-rect.width>.5?appearanceClamp(appearanceCropGesture.startPositionX-(event.clientX-appearanceCropGesture.startX)*100/(g.width-rect.width),0,100):50;
      appearanceCropState.y=g.height-rect.height>.5?appearanceClamp(appearanceCropGesture.startPositionY-(event.clientY-appearanceCropGesture.startY)*100/(g.height-rect.height),0,100):50;
    }else{
    appearanceCropState.x=appearanceClamp(appearanceCropGesture.startPositionX-(event.clientX-appearanceCropGesture.startX)/Math.max(1,rect.width)*100,0,100);
    appearanceCropState.y=appearanceClamp(appearanceCropGesture.startPositionY-(event.clientY-appearanceCropGesture.startY)/Math.max(1,rect.height)*100,0,100);
    }
  }
  updateBackgroundCropper();
}

function backgroundCropperPointerEnd(event) {
  appearanceCropPointers.delete(event.pointerId);
  if(appearanceCropPointers.size===1&&appearanceCropState){
    var entry=Array.from(appearanceCropPointers.entries())[0];
    appearanceCropGesture={type:'pan',id:entry[0],startX:entry[1].x,startY:entry[1].y,startPositionX:appearanceCropState.x,startPositionY:appearanceCropState.y};
  }else if(!appearanceCropPointers.size)appearanceCropGesture=null;
}

async function selectAppearanceImage(file,field,kind) {
  try{
    const session=editSession;
    const prepared=await processAppearanceImage(file,kind);
    if(session!==editSession||!appearancePanelDraft)return;
    const id=originId(uid());
    draftImages.set(id,prepared.blob);
    appearancePanelDraft[field]=id;
    if(field==='interfaceBackgroundAssetId')Object.assign(appearancePanelDraft,{interfaceBackgroundEnabled:true,interfaceBackgroundScale:1,interfaceBackgroundPositionX:50,interfaceBackgroundPositionY:50});
    else if(kind==='background')Object.assign(appearancePanelDraft,{backgroundScale:1,backgroundPositionX:50,backgroundPositionY:50});
    else{var prefix=field==='selfAvatarAssetId'?'selfAvatar':'peerAvatar';appearancePanelDraft[prefix+'Scale']=1;appearancePanelDraft[prefix+'PositionX']=50;appearancePanelDraft[prefix+'PositionY']=50;}
    syncAppearancePanelControls();await applyAppearanceDraft();
    if(field==='interfaceBackgroundAssetId')await openAppearanceImageCropper('background',field);
    else if(kind==='background')await openBackgroundCropper();else await openAvatarCropper(field);
  }catch(error){showChatToast(error&&error.message==='invalid_image'?'请选择 15MB 以内的 JPG、PNG 或 WebP 图片':'这张图片无法使用，请换一张试试');}
}

var appearanceChoiceSelect=null;
function appearanceSelectLabel(select) {
  if(!select)return '选择';
  var label=select.id?document.querySelector('label[for="'+select.id+'"]'):null;
  if(!label){var field=select.closest('.appearance-field');label=field&&field.querySelector('.appearance-field-copy label');}
  return label&&label.textContent.trim()?label.textContent.trim():'选择';
}
function syncAppearanceSelectTriggers() {
  document.querySelectorAll('#chat-appearance-overlay select[data-appearance-field]').forEach(function(select){
    var trigger=select.nextElementSibling&&select.nextElementSibling.classList.contains('appearance-select-trigger')?select.nextElementSibling:null;
    if(!trigger)return;var option=select.options[select.selectedIndex];
    trigger.querySelector('span').textContent=option?option.textContent:'请选择';trigger.disabled=!!select.disabled;
  });
}
function closeAppearanceChoiceSheet() {
  var sheet=document.getElementById('appearance-choice-sheet');if(!sheet)return;
  var wasOpen=sheet.classList.contains('open');sheet.classList.remove('open');sheet.setAttribute('aria-hidden','true');appearanceChoiceSelect=null;if(wasOpen)appearanceCloseSubFocus(sheet);
}
function chooseAppearanceSelectValue(value) {
  if(!appearanceChoiceSelect)return;
  appearanceChoiceSelect.value=value;appearanceChoiceSelect.dispatchEvent(new Event('change',{bubbles:true}));
  closeAppearanceChoiceSheet();
}
function openAppearanceChoiceSheet(select) {
  if(!select||select.disabled)return;
  var sheet=document.getElementById('appearance-choice-sheet');var title=document.getElementById('appearance-choice-title');var options=document.getElementById('appearance-choice-options');
  if(!sheet||!title||!options)return;appearanceChoiceSelect=select;title.textContent=appearanceSelectLabel(select);options.textContent='';
  Array.from(select.options).forEach(function(option){
    var button=document.createElement('button');button.type='button';button.className='appearance-choice-option';button.textContent=option.textContent;
    button.setAttribute('aria-selected',option.value===select.value?'true':'false');button.addEventListener('click',function(){chooseAppearanceSelectValue(option.value);});options.appendChild(button);
  });
  sheet.classList.add('open');sheet.setAttribute('aria-hidden','false');appearanceOpenSubFocus(sheet);
  requestAnimationFrame(function(){var current=options.querySelector('[aria-selected="true"]');if(current)current.focus();});
}
function initAppearanceSelectPickers() {
  document.querySelectorAll('#chat-appearance-overlay select[data-appearance-field]').forEach(function(select){
    if(select.classList.contains('appearance-native-select'))return;select.classList.add('appearance-native-select');
    var trigger=document.createElement('button');trigger.type='button';trigger.className='appearance-select-trigger';trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-label',appearanceSelectLabel(select));
    var text=document.createElement('span');trigger.appendChild(text);select.insertAdjacentElement('afterend',trigger);trigger.addEventListener('click',function(){openAppearanceChoiceSheet(select);});
  });
  syncAppearanceSelectTriggers();
}

var appearanceColorInput=null;
var appearanceColorOriginal='#000000';
var appearanceColorState={h:0,s:0,v:0};
function appearanceNormalizeHex(value) {
  var text=String(value||'').trim();if(text.charAt(0)!=='#')text='#'+text;
  if(/^#[0-9a-f]{3}$/i.test(text))text='#'+text.slice(1).split('').map(function(part){return part+part;}).join('');
  return /^#[0-9a-f]{6}$/i.test(text)?text.toLowerCase():'#000000';
}
function appearanceHexToHsv(value) {
  var hex=appearanceNormalizeHex(value);var r=parseInt(hex.slice(1,3),16)/255;var g=parseInt(hex.slice(3,5),16)/255;var b=parseInt(hex.slice(5,7),16)/255;
  var max=Math.max(r,g,b);var min=Math.min(r,g,b);var delta=max-min;var h=0;
  if(delta){if(max===r)h=60*(((g-b)/delta)%6);else if(max===g)h=60*((b-r)/delta+2);else h=60*((r-g)/delta+4);}
  if(h<0)h+=360;return {h:h,s:max?delta/max*100:0,v:max*100};
}
function appearanceHsvToHex(h,s,v) {
  h=((Number(h)%360)+360)%360;s=appearanceClamp(s,0,100)/100;v=appearanceClamp(v,0,100)/100;
  var c=v*s;var x=c*(1-Math.abs((h/60)%2-1));var m=v-c;var rgb=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
  return '#'+rgb.map(function(part){return Math.round((part+m)*255).toString(16).padStart(2,'0');}).join('');
}
function appearanceColorLabel(input) {
  if(!input)return '选择颜色';if(input.title)return input.title;
  var field=input.closest('.appearance-field');var label=field&&field.querySelector('.appearance-field-copy label,.appearance-field-copy strong');return label&&label.textContent.trim()?label.textContent.trim()+'颜色':'选择颜色';
}
function syncAppearanceColorTriggers() {
  document.querySelectorAll('#chat-appearance-overlay input[type="color"][data-appearance-field],#chat-appearance-overlay input[type="color"][data-mobile-icon-field]').forEach(function(input){
    var trigger=input.nextElementSibling&&input.nextElementSibling.classList.contains('appearance-color-trigger')?input.nextElementSibling:null;if(!trigger)return;
    trigger.disabled=!!input.disabled;trigger.setAttribute('aria-label',appearanceColorLabel(input));var swatch=trigger.querySelector('.appearance-color-trigger-swatch');if(swatch)swatch.style.backgroundColor=appearanceNormalizeHex(input.value);
  });
}
function renderAppearanceColorDraft(notify) {
  if(!appearanceColorInput)return;var hex=appearanceHsvToHex(appearanceColorState.h,appearanceColorState.s,appearanceColorState.v);appearanceColorInput.value=hex;
  var plane=document.getElementById('appearance-color-plane');if(plane){plane.style.setProperty('--appearance-picker-hue',String(Math.round(appearanceColorState.h)));var pointer=document.getElementById('appearance-color-plane-pointer');if(pointer){pointer.style.left=appearanceColorState.s+'%';pointer.style.top=(100-appearanceColorState.v)+'%';}}
  var hue=document.getElementById('appearance-color-hue');if(hue)hue.value=String(Math.round(appearanceColorState.h));
  var value=document.getElementById('appearance-color-value');if(value)value.textContent=hex;var hexInput=document.getElementById('appearance-color-hex');if(hexInput&&document.activeElement!==hexInput)hexInput.value=hex.toUpperCase();
  var preview=document.getElementById('appearance-color-preview');if(preview)preview.style.backgroundColor=hex;syncAppearanceColorTriggers();if(notify)appearanceColorInput.dispatchEvent(new Event('input',{bubbles:true}));
}
function setAppearanceColorFromHex(value,notify) {
  if(!/^#?[0-9a-f]{6}$/i.test(String(value||'').trim()))return false;appearanceColorState=appearanceHexToHsv(value);renderAppearanceColorDraft(notify);return true;
}
function updateAppearanceColorPlane(event) {
  var plane=document.getElementById('appearance-color-plane');if(!appearanceColorInput||!plane)return;var rect=plane.getBoundingClientRect();
  appearanceColorState.s=appearanceClamp((event.clientX-rect.left)/rect.width*100,0,100);appearanceColorState.v=100-appearanceClamp((event.clientY-rect.top)/rect.height*100,0,100);renderAppearanceColorDraft(true);
}
function closeAppearanceColorSheet(confirm) {
  var sheet=document.getElementById('appearance-color-sheet');if(!sheet||!sheet.classList.contains('open'))return;
  if(!confirm&&appearanceColorInput){appearanceColorInput.value=appearanceColorOriginal;appearanceColorInput.dispatchEvent(new Event('input',{bubbles:true}));}
  sheet.classList.remove('open');sheet.setAttribute('aria-hidden','true');appearanceColorInput=null;appearanceCloseSubFocus(sheet);
}
function openAppearanceColorSheet(input) {
  if(!input||input.disabled)return;closeAppearanceChoiceSheet();appearanceColorInput=input;appearanceColorOriginal=appearanceNormalizeHex(input.value);appearanceColorState=appearanceHexToHsv(appearanceColorOriginal);
  var title=document.getElementById('appearance-color-title');if(title)title.textContent=appearanceColorLabel(input);var sheet=document.getElementById('appearance-color-sheet');if(!sheet)return;
  sheet.classList.add('open');sheet.setAttribute('aria-hidden','false');appearanceOpenSubFocus(sheet);renderAppearanceColorDraft(false);requestAnimationFrame(function(){document.getElementById('appearance-color-plane').focus();});
}
function initAppearanceColorPickers() {
  document.querySelectorAll('#chat-appearance-overlay input[type="color"][data-appearance-field],#chat-appearance-overlay input[type="color"][data-mobile-icon-field]').forEach(function(input){
    if(input.classList.contains('appearance-color-native'))return;input.classList.add('appearance-color-native');
    var trigger=document.createElement('button');trigger.type='button';trigger.className='appearance-color-trigger';trigger.setAttribute('aria-haspopup','dialog');var swatch=document.createElement('span');swatch.className='appearance-color-trigger-swatch';trigger.appendChild(swatch);input.insertAdjacentElement('afterend',trigger);trigger.addEventListener('click',function(){openAppearanceColorSheet(input);});
  });
  syncAppearanceColorTriggers();
}

  const commonFields=CHAT_APPEARANCE_GLOBAL_FIELDS.filter(key=>key.startsWith('interface')||['pageTextColor','pageTextSize','fontFamily'].includes(key));
  const chatFields=Object.keys(CHAT_APPEARANCE_SCHEMA).filter(key=>!commonFields.includes(key));
  const iconDefaults={style:'line',size:28,color:'#252525',followColor:true};
  let icons={...iconDefaults},iconDraft=null,iconOriginal=null;
  const cleanIcons=v=>({style:['line','round','bold'].includes(v?.style)?v.style:'line',size:Math.round(Math.min(44,Math.max(18,Number(v?.size)||28))),color:/^#[0-9a-f]{6}$/i.test(v?.color||'')?v.color:'#252525',followColor:v?.followColor!==false});
  function applyIcons(){
    const root=document.documentElement,c=iconDraft||icons;
    if(!enabled()){root.removeAttribute('data-mobile-icon-style');return;}
    root.dataset.mobileIconStyle=c.style;
    root.style.setProperty('--mobile-icon-size',c.size+'px');
    const pageColor=getComputedStyle(root).getPropertyValue('--page-text-color').trim()||'#252525';
    root.style.setProperty('--mobile-icon-color',c.followColor?'var(--page-text-color,#252525)':c.color);
    const rgb=hex=>{const n=parseInt(appearanceContrastColor(hex).slice(1),16);return [(n>>16)&255,(n>>8)&255,n&255].join(',');};
    root.style.setProperty('--mobile-text-surface-rgb',rgb(pageColor));
    root.style.setProperty('--mobile-icon-surface-rgb',rgb(c.followColor?pageColor:c.color));
    const readable=hex=>{
      const n=parseInt(hex.slice(1),16),v=[(n>>16)&255,(n>>8)&255,n&255].map(x=>{const y=x/255;return y<=.04045?y/12.92:Math.pow((y+.055)/1.055,2.4);});
      const luminance=v[0]*.2126+v[1]*.7152+v[2]*.0722;
      return (luminance+.05)/.05>=1.05/(luminance+.05)?'#000000':'#ffffff';
    };
    const surface=readable(pageColor),iconSurface=readable(c.followColor?pageColor:c.color);
    root.style.setProperty('--mobile-settings-surface',surface);
    root.style.setProperty('--mobile-settings-ink',pageColor);
    root.style.setProperty('--mobile-settings-secondary',surface==='#000000'?'#d4d4d4':'#333333');
    root.style.setProperty('--mobile-menu-surface',iconSurface);
    root.style.setProperty('--mobile-text-outline',surface);
  }
  function syncIcons(){
    if(!iconDraft)return;
    overlay.querySelectorAll('[data-mobile-icon-field]').forEach(input=>{const value=iconDraft[input.dataset.mobileIconField];if(input.type==='checkbox')input.checked=value;else input.value=String(value);});
    document.getElementById('mobile-icon-size-output').textContent=iconDraft.size+'px';
    document.getElementById('mobile-icon-color').disabled=iconDraft.followColor;
    syncAppearanceColorTriggers();
    if(JSON.stringify(iconDraft)!==JSON.stringify(iconOriginal))document.getElementById('appearance-undo').disabled=false;
  }
  const iconTab=document.createElement('button');iconTab.type='button';iconTab.className='appearance-tab';iconTab.dataset.appearanceTab='icons';iconTab.dataset.appearanceScope='global';iconTab.dataset.mobileOnly='true';iconTab.setAttribute('role','tab');iconTab.textContent='图标';iconTab.hidden=true;
  overlay.querySelector('.appearance-tabs').append(iconTab);
  const iconSection=document.createElement('section');iconSection.id='appearance-section-icons';iconSection.className='appearance-panel-section';iconSection.dataset.appearanceSection='icons';iconSection.dataset.appearanceScope='global';iconSection.dataset.mobileOnly='true';iconSection.hidden=true;
  iconSection.innerHTML=`<div class="appearance-panel-body">
    <div class="appearance-field"><div class="appearance-field-copy"><label for="mobile-icon-style">图标样式</label></div><div class="appearance-control"><select id="mobile-icon-style" data-mobile-icon-field="style" aria-label="图标样式"><option value="line">线条</option><option value="round">圆底</option><option value="bold">粗线</option></select></div></div>
    <div class="appearance-field"><div class="appearance-field-copy"><label for="mobile-icon-size">图标大小</label></div><div class="appearance-control appearance-control-row"><input id="mobile-icon-size" type="range" min="18" max="44" step="1" data-mobile-icon-field="size"><output id="mobile-icon-size-output"></output></div></div>
    <div class="appearance-field"><div class="appearance-field-copy"><label for="mobile-icon-follow">跟随界面文字颜色</label></div><label class="appearance-switch"><input id="mobile-icon-follow" type="checkbox" role="switch" data-mobile-icon-field="followColor"><span></span></label></div>
    <div class="appearance-field"><div class="appearance-field-copy"><label for="mobile-icon-color">自定义图标颜色</label></div><div class="appearance-control"><input id="mobile-icon-color" type="color" data-mobile-icon-field="color" title="自定义图标颜色"></div></div>
    <p class="appearance-inline-note">上方预览同步显示，主页、聊天列表、底部导航、抽屉和聊天“＋”菜单共用。</p></div>`;
  document.getElementById('appearance-inline-note').before(iconSection);iconTab.id='appearance-tab-icons';iconTab.setAttribute('aria-controls',iconSection.id);iconSection.setAttribute('role','tabpanel');iconSection.setAttribute('aria-labelledby',iconTab.id);
  const iconPreview=document.createElement('div');iconPreview.className='appearance-icons-preview mobile-icon-preview';iconPreview.setAttribute('aria-label','统一图标预览');iconPreview.dataset.interfacePreview='outer';
  iconPreview.innerHTML=[['garden','兴趣花园'],['theme','统一外观'],['photo','图片'],['talk-list','聊天'],['house','主页'],['tune','设置']].map(([id,label])=>'<span class="appearance-icon-sample"><svg aria-hidden="true"><use href="#'+id+'"></use></svg><small>'+label+'</small></span>').join('');
  document.getElementById('appearance-preview').append(iconPreview);
  iconSection.addEventListener('input',event=>{const key=event.target.dataset.mobileIconField;if(!key||!iconDraft)return;iconDraft=cleanIcons({...iconDraft,[key]:event.target.type==='checkbox'?event.target.checked:event.target.value});applyIcons();syncIcons();});
  const originalScopes=new Map(Array.from(overlay.querySelectorAll('[data-appearance-scope]'),node=>[node,node.dataset.appearanceScope]));
  const chromeIconCopy=overlay.querySelector('[data-appearance-field="chromeIconColor"]').closest('.appearance-field').querySelector('.appearance-field-copy');
  const chromeIconLabels=new Map(Array.from(chromeIconCopy.children,node=>[node,node.textContent]));
  function restoreScopes(){chromeIconLabels.forEach((text,node)=>node.textContent=text);originalScopes.forEach((scope,node)=>node.dataset.appearanceScope=scope);overlay.querySelectorAll('[data-mobile-hidden]').forEach(node=>node.removeAttribute('data-mobile-hidden'));}
  function syncScopes(){
    restoreScopes();
    chromeIconCopy.querySelector('label').textContent='输入区图标';
    chromeIconCopy.querySelector('small').textContent='语音、加号和发送按钮，顶部菜单跟随主界面图标设置';
    ['bubble','chrome'].forEach(key=>overlay.querySelectorAll('[data-appearance-tab="'+key+'"],[data-appearance-section="'+key+'"]').forEach(node=>node.dataset.appearanceScope='conversation'));
    overlay.querySelectorAll('[data-appearance-tab="text"],[data-appearance-section="text"]').forEach(node=>node.dataset.appearanceScope=appearancePanelMode);
    overlay.querySelectorAll('#appearance-section-text [data-appearance-field]').forEach(input=>{
      if((appearancePanelMode==='global')!==commonFields.includes(input.dataset.appearanceField))input.closest('.appearance-field').dataset.mobileHidden='true';
    });
    overlay.querySelectorAll('#appearance-section-text .appearance-bubble-side-card').forEach(card=>{
      if(Array.from(card.querySelectorAll('.appearance-field')).every(field=>field.dataset.mobileHidden==='true'))card.dataset.mobileHidden='true';
    });
  }
  function setAppearanceTab(tab){

    syncScopes();const allowed=appearancePanelMode==='global'?['interface','text','icons']:['background','avatar','bubble','chrome','text'];
    const selected=allowed.includes(tab)?tab:allowed[0];
    overlay.querySelectorAll('[data-appearance-tab]').forEach(node=>{const visible=node.dataset.appearanceScope===appearancePanelMode;node.hidden=!visible;const active=visible&&node.dataset.appearanceTab===selected;node.setAttribute('aria-selected',String(active));node.tabIndex=active?0:-1;});
    overlay.querySelectorAll('[data-appearance-section]').forEach(node=>{const active=node.dataset.appearanceScope===appearancePanelMode&&node.dataset.appearanceSection===selected;node.hidden=!active;node.classList.toggle('is-active',active);if(active)node.open=true;});
    overlay.querySelector('.appearance-tabs').dataset.mode=appearancePanelMode;
    const preview=document.getElementById('appearance-preview');preview.dataset.panelMode=appearancePanelMode;preview.dataset.activeTab=selected;
    document.getElementById('appearance-section-scroll').scrollTop=0;
  };
function initChatAppearance() {
  document.getElementById('appearance-close').addEventListener('click',function(){closeChatAppearance(true);});
  document.getElementById('appearance-cancel').addEventListener('click',function(){closeChatAppearance(true);});
  $('appearance-save').onclick=saveChatAppearance;
  $('appearance-reset').onclick=resetAppearanceDraft;
  $('appearance-undo').onclick=()=>openPresets();
  document.querySelectorAll('[data-appearance-tab]').forEach(function(button){
    button.addEventListener('click',function(){setAppearanceTab(button.getAttribute('data-appearance-tab'));});
    button.addEventListener('keydown',function(event){
      if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
      event.preventDefault();var tabs=Array.from(document.querySelectorAll('[data-appearance-tab]')).filter(function(tab){return !tab.hidden;}).sort((a,b)=>a.offsetLeft-b.offsetLeft);var index=tabs.indexOf(button);
      var next=tabs[(index+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length];next.focus();setAppearanceTab(next.getAttribute('data-appearance-tab'));
    });
  });
  document.querySelectorAll('#chat-appearance-overlay [data-appearance-field]').forEach(function(input){
    var eventName=input.tagName==='SELECT'||input.type==='checkbox'?'change':'input';
    input.addEventListener(eventName,function(){
      if(!appearancePanelDraft)return;var field=input.getAttribute('data-appearance-field');var raw=input.type==='checkbox'?input.checked:input.hasAttribute('data-transparency')?1-Number(input.value)/100:input.value;
      var clean=sanitizeChatAppearance((function(){var value={};value[field]=raw;return value;})(),true);
      if(Object.prototype.hasOwnProperty.call(clean,field))appearancePanelDraft[field]=clean[field];
      if(field==='unifiedBubbleStyle')appearancePanelDraft.unifiedBubbleColor=appearancePanelDraft.unifiedBubbleStyle;
      if(field==='bubbleMaterial'||field==='chromeMaterial')applyAppearanceMaterialPreset(field,appearancePanelDraft[field]);
      if(appearancePanelDraft.unifiedBubbleStyle&&(field==='unifiedBubbleStyle'||field.indexOf('self')===0||field==='bubbleMaterial'))syncUnifiedBubbleStyle(appearancePanelDraft);
      if(appearancePanelDraft.chromeSyncBubbleStyle){
        if(field==='chromeSyncBubbleStyle'||field==='bubbleMaterial')syncChromeToBubbleStyle(appearancePanelDraft,true);
        else if(field==='bubbleBlur')appearancePanelDraft.chromeBlur=appearancePanelDraft.bubbleBlur;
        else if(field==='bubbleSaturation')appearancePanelDraft.chromeSaturation=appearancePanelDraft.bubbleSaturation;
        else if(field==='selfBubbleColor')appearancePanelDraft.chromeColor=appearancePanelDraft.selfBubbleColor;
        else if(field==='selfBubbleOpacity')appearancePanelDraft.chromeOpacity=appearancePanelDraft.selfBubbleOpacity;
        else syncChromeToBubbleStyle(appearancePanelDraft,false);
      }
      syncAppearancePanelControls();applyAppearanceDraft();
    });
  });
  initAppearanceSelectPickers();initAppearanceColorPickers();
  document.querySelectorAll('[data-clear-appearance-asset]').forEach(function(button){button.addEventListener('click',function(){
    if(!appearancePanelDraft)return;var field=button.getAttribute('data-clear-appearance-asset');appearancePanelDraft[field]='';
    if(field==='backgroundAssetId')Object.assign(appearancePanelDraft,{backgroundScale:1,backgroundPositionX:50,backgroundPositionY:50});
    else{var prefix=field==='interfaceBackgroundAssetId'?'interfaceBackground':field==='selfAvatarAssetId'?'selfAvatar':'peerAvatar';appearancePanelDraft[prefix+'Scale']=1;appearancePanelDraft[prefix+'PositionX']=50;appearancePanelDraft[prefix+'PositionY']=50;}
    syncAppearancePanelControls();applyAppearanceDraft();
  });});
  document.getElementById('appearance-background-file').addEventListener('change',function(){if(this.files[0])selectAppearanceImage(this.files[0],'backgroundAssetId','background');this.value='';});
  document.getElementById('appearance-self-avatar-file').addEventListener('change',function(){if(this.files[0])selectAppearanceImage(this.files[0],'selfAvatarAssetId','avatar');this.value='';});
  document.getElementById('appearance-peer-avatar-file').addEventListener('change',function(){if(this.files[0])selectAppearanceImage(this.files[0],'peerAvatarAssetId','avatar');this.value='';});
  document.getElementById('appearance-interface-file').addEventListener('change',function(){if(this.files[0])selectAppearanceImage(this.files[0],'interfaceBackgroundAssetId','background');this.value='';});
  document.getElementById('appearance-interface-position-button').addEventListener('click',function(){openAppearanceImageCropper('background','interfaceBackgroundAssetId');});
  document.querySelectorAll('[data-interface-preview-switch]').forEach(function(button){button.addEventListener('click',function(){
    var mode=button.getAttribute('data-interface-preview-switch');
    document.querySelectorAll('[data-interface-effects]').forEach(function(card){card.hidden=card.getAttribute('data-interface-effects')!==mode;});document.querySelector('.appearance-interface-preview').setAttribute('data-interface-preview',mode);
    document.querySelectorAll('[data-interface-preview-switch]').forEach(function(item){item.setAttribute('aria-pressed',String(item===button));});
    document.getElementById('interface-preview-title').textContent=mode==='outer'?'主页':'兴趣花园';
    document.getElementById('interface-preview-subtitle').textContent=mode==='outer'?'外层页面':'组件内部';
    document.getElementById('interface-preview-card-title').textContent=mode==='outer'?'兴趣花园':'手记';
    document.getElementById('interface-preview-other').textContent=mode==='outer'?'统一外观':'探索';
    document.getElementById('interface-preview-card-description').textContent=mode==='outer'?'花园手记':'样式预览';
  });});
  document.getElementById('appearance-background-position-button').addEventListener('click',openBackgroundCropper);
  document.querySelectorAll('[data-appearance-crop-field]').forEach(function(button){button.addEventListener('click',function(){openAvatarCropper(button.getAttribute('data-appearance-crop-field'));});});
  document.getElementById('appearance-cropper-cancel').addEventListener('click',function(){closeBackgroundCropper(false);});
  document.getElementById('appearance-cropper-done').addEventListener('click',function(){closeBackgroundCropper(true);});
  document.getElementById('appearance-cropper-reset').addEventListener('click',function(){if(!appearanceCropState)return;Object.assign(appearanceCropState,{scale:1,x:50,y:50});updateBackgroundCropper();});
  document.getElementById('appearance-cropper-zoom').addEventListener('input',function(){if(!appearanceCropState)return;appearanceCropState.scale=appearanceClamp(this.value,1,4);updateBackgroundCropper();});
  var cropFrame=document.getElementById('appearance-cropper-frame');
  cropFrame.addEventListener('pointerdown',backgroundCropperPointerDown);cropFrame.addEventListener('pointermove',backgroundCropperPointerMove);
  cropFrame.addEventListener('pointerup',backgroundCropperPointerEnd);cropFrame.addEventListener('pointercancel',backgroundCropperPointerEnd);cropFrame.addEventListener('lostpointercapture',backgroundCropperPointerEnd);
  document.getElementById('appearance-choice-close').addEventListener('click',closeAppearanceChoiceSheet);
  document.getElementById('appearance-choice-sheet').addEventListener('click',function(e){if(e.target===this)closeAppearanceChoiceSheet();});
  document.getElementById('appearance-color-cancel').addEventListener('click',function(){closeAppearanceColorSheet(false);});
  document.getElementById('appearance-color-confirm').addEventListener('click',function(){closeAppearanceColorSheet(true);});
  document.getElementById('appearance-color-sheet').addEventListener('click',function(e){if(e.target===this)closeAppearanceColorSheet(false);});
  document.getElementById('appearance-color-hue').addEventListener('input',function(){if(!appearanceColorInput)return;appearanceColorState.h=Number(this.value);renderAppearanceColorDraft(true);});
  document.getElementById('appearance-color-hex').addEventListener('input',function(){setAppearanceColorFromHex(this.value,true);});
  document.getElementById('appearance-color-hex').addEventListener('blur',function(){if(!setAppearanceColorFromHex(this.value,true))this.value=appearanceHsvToHex(appearanceColorState.h,appearanceColorState.s,appearanceColorState.v).toUpperCase();});
  document.querySelectorAll('[data-appearance-color-preset]').forEach(function(button){button.addEventListener('click',function(){setAppearanceColorFromHex(button.getAttribute('data-appearance-color-preset'),true);});});
  var colorPlane=document.getElementById('appearance-color-plane');colorPlane.addEventListener('pointerdown',function(e){e.preventDefault();colorPlane.setPointerCapture(e.pointerId);updateAppearanceColorPlane(e);});colorPlane.addEventListener('pointermove',function(e){if(colorPlane.hasPointerCapture(e.pointerId))updateAppearanceColorPlane(e);});
}

function faceText(chat,side){
  return side==='self'?'我':chat.name==='联系人 A'?'A':Array.from(chat.name||'A')[0];
}
function assetSet(config,fields,images){
  const values=pickChatAppearanceFields(config,fields),assets={};
  for(const [key,id] of Object.entries(values)){
    if(!key.endsWith('AssetId')||!id)continue;
    const blob=images.get(id);
    if(!(blob instanceof Blob))throw new Error('missing image');
    assets[id]=blob;
  }
  return {values,assets};
}
// Existing wallpapers and avatars remain usable until replaced in this editor.
function readStyle(chat){
  const shared=preferences().mobileStyle,own=chat.mobileStyle;
  const values={...shared?.values,...own?.values};
  const images=new Map(Object.entries({...shared?.assets,...own?.assets}));
  if(!own){
    const old=legacy(chat);
    for(const [key,field] of Object.entries({mine:'selfBubbleColor',other:'peerBubbleColor',size:'fontSize',bg:'backgroundColor',blur:'bubbleBlur'})){
      if(old[key]!=null)values[field]=old[key];
    }
    if(old.radius!=null)values.peerRadius=values.selfRadius=old.radius;
    if(old.opacity!=null)values.selfBubbleOpacity=old.opacity/100;
    for(const [field,blob] of [['backgroundAssetId',old.wallpaper],['selfAvatarAssetId',old.self?.blob],['peerAvatarAssetId',old.peer?.blob]]){
      if(!(blob instanceof Blob))continue;
      const id=originId(uid());
      images.set(id,blob);values[field]=id;
    }
  }
  return {values:sanitizeChatAppearance(values,false),images};
}
function setInterface(node,c,url){
  const s=(k,v)=>node.style.setProperty('--'+k,v);
  s('page-text-color',c.pageTextColor);s('page-text-size',c.pageTextSize+'px');
  s('interface-font',appearanceFontStack(c.fontFamily));s('iface-color',c.interfaceBackgroundColor);
  s('iface-image',url?'url("'+url+'")':'none');
  s('iface-position',c.interfaceBackgroundPositionX+'% '+c.interfaceBackgroundPositionY+'%');
  s('iface-scale',c.interfaceBackgroundScale);
  s('iface-filter','brightness('+c.interfaceBackgroundBrightness+'%) contrast('+c.interfaceBackgroundContrast+'%) saturate('+c.interfaceBackgroundSaturation+'%)');
  for(const key of ['Outer','Inner']){
    const prefix='iface-'+key.toLowerCase()+'-';
    s(prefix+'opacity',c['interface'+key+'ImageOpacity']);
    s(prefix+'blur',c['interface'+key+'ImageBlur']+'px');
    s(prefix+'paper','rgba(248,248,247,'+c['interface'+key+'PanelOpacity']+')');
    s(prefix+'frost','blur('+c['interface'+key+'PanelBlur']+'px)');
  }
  s('iface-border',c.interfaceBorderEnabled?c.interfaceBorderWidth+'px solid '+appearanceHexToRgba(c.interfaceBorderColor,c.interfaceBorderOpacity):'1px solid var(--color-border)');
  node.dataset.interfaceEnabled=String(c.interfaceBackgroundEnabled);
  node.dataset.customBorder=String(c.interfaceBorderEnabled);
}
function paintFace(el,chat,role){
  if(!enabled() || !chat.mobileStyle)return false;
  const c=chat.mobileStyle.values,id=c[role+'AvatarAssetId'];
  el.style.backgroundImage='';
  appearanceSetAvatarNode(el,sourceURL(id,chat.mobileStyle.assets[id]),c[role+'AvatarText']||faceText(chat,role),appearanceAvatarFraming(c,role));
  return true;
}
// Exports use the visible chat crop, never the old desktop wallpaper or the full source photo.
function exportStyle(chat){
  if(!enabled()||!chat.mobileStyle)return null;
  const {values:c,images}=readStyle(chat);
  if(c.unifiedBubbleStyle)syncUnifiedBubbleStyle(c);
  const id=c.backgroundAssetId,blob=images.get(id);
  const style={mine:c.selfBubbleColor,other:c.peerBubbleColor,selfInk:c.selfTextColor,peerInk:c.peerTextColor,
    selfRadius:c.selfRadius,peerRadius:c.peerRadius,size:c.fontSize,bg:c.backgroundColor};
  if(!id||!blob||!c.backgroundOpacity)return style;
  const live=appearanceWallpaperNodes.get(room);
  const w=live?.width||room.clientWidth,h=live?.height||room.clientHeight;
  if(!w||!h)return style;
  style.crop=async()=>{
    const {image,width,height}=await appearanceRenderWallpaper(c,sourceURL(id,blob));
    const g=appearanceImageGeometry(w,h,width,height,c.backgroundScale,c.backgroundPositionX,c.backgroundPositionY);
    const tile=document.createElement('canvas');
    tile.width=860;tile.height=Math.max(1,Math.round(860*h/w));
    const ctx=tile.getContext('2d');
    ctx.drawImage(image,-g.left*width/g.width,-g.top*height/g.height,w*width/g.width,h*height/g.height,0,0,tile.width,tile.height);
    if(!c.backgroundBlur)return tile;
    const soft=document.createElement('canvas');
    soft.width=tile.width;soft.height=tile.height;
    const out=soft.getContext('2d');
    if(!('filter' in out))throw new Error('当前浏览器无法安全导出模糊壁纸，请隐藏壁纸。');
    out.filter='blur('+(c.backgroundBlur*tile.width/w)+'px)';
    out.drawImage(tile,0,0);
    return soft;
  };
  return style;
}
function decorateMessages(c,chat){
  let prev='';
  for(const row of room.querySelectorAll('#messages .message-row,#buffer .message-row')){
    row.querySelector('.side-face')?.remove();
    const role=row.classList.contains('mine')?'self':'peer';
    row.classList.toggle('starts-group',!!prev&&prev!==role);
    if(c.avatarMode==='both'||c.avatarMode===role){
      const face=document.createElement('span');
      face.className='side-face';face.setAttribute('aria-hidden','true');
      if(prev===role)face.style.visibility='hidden';
      else paintFace(face,chat,role);
      row.prepend(face);
    }
    prev=role;
  }
}
let paintRevision=0;
function paint(chat){
  const tick=++paintRevision,shared=preferences().mobileStyle;
  const on=enabled();
  root.toggleAttribute('data-public-mobile',on);
  room.toggleAttribute('data-custom-chat',on&&!!chat.mobileStyle);
  root.toggleAttribute('data-custom-interface',on&&!!shared);
  if(!on)return;
  const base=sanitizeChatAppearance(shared?.values,false);
  icons=cleanIcons(shared?.icons||iconDefaults);
  const surface=appearancePanelMode==='global'&&overlay.open&&appearancePanelDraft;
  const imageId=surface?surface.interfaceBackgroundAssetId:base.interfaceBackgroundAssetId;
  setInterface(root,surface||base,sourceURL(imageId,surface?draftImages.get(imageId):shared?.assets[imageId]));
  if(!overlay.open)iconDraft=null;
  applyIcons();
  if(!chat.mobileStyle)return;
  const {values:c,images}=readStyle(chat);
  decorateMessages(c,chat);
  const original=sourceURL(c.backgroundAssetId,images.get(c.backgroundAssetId));
  appearanceSetStyleTokens(room,c,{background:original},false);
  if(original)appearanceRenderWallpaper(c,original,()=>tick===paintRevision).then(wallpaper=>{
    if(wallpaper&&tick===paintRevision)appearanceSetStyleTokens(room,c,{wallpaper},false);
  }).catch(()=>{ /* retain the image with CSS adjustments */ });
}
let draftRevision=0;
async function applyAppearanceDraft(){
  if(!appearancePanelDraft)return;
  const rev=++draftRevision,c=sanitizeChatAppearance(appearancePanelDraft,false);
  const valid=()=>rev===draftRevision&&!!appearancePanelDraft;
  if(appearancePanelMode==='global'){
    setInterface(root,c,appearanceGetAssetUrl(c.interfaceBackgroundAssetId));applyIcons();
  }
  const urls=await appearanceResolveUrls(c,valid);
  if(!valid())return;
  renderAppearancePreview(c,urls);
  setInterface($('appearance-preview'),c,urls.interfaceBackground);
  setAppearanceSaveError(urls.wallpaperError?{code:'wallpaper_render_failed'}:null);
}
function openChatAppearance(global){
  if(overlay.open)return;
  const chat=editingChat=currentChat(),data=readStyle(chat);
  activeConversationId=chat.id;editSession++;
  appearancePanelMode=global?'global':'conversation';
  appearancePanelDraft=data.values;
  draftImages.clear();data.images.forEach((blob,id)=>draftImages.set(id,blob));
  iconOriginal={...icons};iconDraft=global?{...icons}:null;
  setAppearanceSaveError(null);
  $('appearance-title').textContent=global?'界面外观':chat.name+'的聊天外观';
  $('appearance-scope-label').textContent=global?'主界面背景、文字与图标':'背景、头像、气泡与标题栏 · 只影响当前窗口';
  $('appearance-inline-note').textContent=global?'保存在当前设备，聊天气泡和标题栏在各窗口单独设置。':'保存在当前设备，其他聊天窗口的外观保持各自设置。';
  $('appearance-reset').textContent=global?'恢复界面默认外观':'恢复当前聊天默认';
  $('appearance-preview-header-name').textContent=chat.name;
  overlay.querySelector('[data-interface-preview-switch="outer"]').click();
  appearanceBeginFocusSession(document.activeElement);
  setAppearanceTab(global?'interface':'background');
  syncAppearancePanelControls();
  overlay.classList.add('open');overlay.setAttribute('aria-hidden','false');
  overlay.showModal();appearanceSyncFocusScope(false);
  $('appearance-close').focus({preventScroll:true});
  applyAppearanceDraft();
}
function closeChatAppearance(){
  if(!appearancePanelDraft || $('appearance-save').disabled)return;
  ++editSession;++draftRevision;
  if(appearanceFocusSession)appearanceFocusSession.closing=true;
  if($('appearance-presets').classList.contains('open'))closePresets();
  closeBackgroundCropper(false);closeAppearanceChoiceSheet();closeAppearanceColorSheet(false);
  appearancePanelDraft=null;iconDraft=null;
  overlay.classList.remove('open');overlay.setAttribute('aria-hidden','true');
  if(overlay.open)overlay.close();
  $('editor-toast').hidden=true;
  appearanceEndFocusSession();restoreScopes();
  const retained={...currentChat()?.mobileStyle?.assets,...preferences().mobileStyle?.assets};
  for(const id of draftImages.keys())if(!retained[id]){
    const url=assetUrls.get(id);
    if(url){URL.revokeObjectURL(url);appearanceWallpaperImages.delete(url);assetUrls.delete(id);}
  }
  draftImages.clear();editingChat=null;paint(currentChat());
}
async function saveChatAppearance(){
  const button=$('appearance-save');
  if(button.disabled||!appearancePanelDraft)return;
  setAppearanceSaveError(null);button.disabled=true;button.textContent='保存中…';
  let saved=false;
  try{
    const global=appearancePanelMode==='global';
    const data=assetSet(appearancePanelDraft,global?commonFields:chatFields,draftImages);
    if(global)await savePreferences({mobileStyle:{...data,icons:cleanIcons(iconDraft)}});
    else await change(activeConversationId,c=>{c.mobileStyle=data;});
    saved=true;
  }catch(error){setAppearanceSaveError(error);}
  finally{button.disabled=false;button.textContent='保存';}
  if(saved){closeChatAppearance();toast('外观已保存在当前设备');}
}
function resetAppearanceDraft(){
  const global=appearancePanelMode==='global';
  if(global){iconDraft={...iconDefaults};applyIcons();}
  for(const key of global?commonFields:chatFields)appearancePanelDraft[key]=CHAT_APPEARANCE_DEFAULTS[key];
  syncAppearancePanelControls();applyAppearanceDraft();
}
overlay.addEventListener('close',()=>{if(!overlay.open)closeChatAppearance();});

let openPresets,closePresets;
function installLocalPresets(){
 const overlay=document.getElementById('chat-appearance-overlay');if(!overlay)return;
 // Presets can move between chats without copying anyone's avatar.
 const keys=scope=>scope==='interface'?commonFields:chatFields.filter(k=>!/avatar/i.test(k));
 const manager=document.createElement('section');manager.id='appearance-presets';manager.className='appearance-presets';manager.setAttribute('role','dialog');manager.setAttribute('aria-label','本机外观预设');manager.tabIndex=-1;
 manager.innerHTML="<header><button type=\"button\" data-presets-close aria-label=\"返回外观设置\">‹</button><strong>外观预设</strong><button type=\"button\" data-presets-new aria-label=\"保存当前外观至本机\" title=\"保存当前外观至本机\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" aria-hidden=\"true\"><path d=\"M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4\"/></svg></button></header><p class=\"presets-notice\" role=\"status\" hidden></p><div class=\"presets-gallery\" tabindex=\"0\" aria-label=\"上下滑动选择预设卡片\"><div class=\"presets-track\"><div class=\"presets-stage\"></div></div></div><button class=\"presets-more\" hidden type=\"button\">加载更多</button><dialog class=\"preset-save-dialog\" aria-labelledby=\"preset-save-title\"><header><strong id=\"preset-save-title\">保存当前外观</strong><button type=\"button\" data-save-cancel aria-label=\"取消保存\">×</button></header><div class=\"preset-save-preview\"></div><p data-save-question>是否将这个外观预设保存至本机？</p><button type=\"button\" data-save-confirm>确认保存</button><form hidden><label>预设名称<input aria-label=\"预设名称\" maxlength=\"40\" placeholder=\"给预设起个名字\" autocomplete=\"off\" autocapitalize=\"off\"></label><button type=\"submit\">保存到本机</button></form><p class=\"preset-save-status\" role=\"status\"></p></dialog>";
 overlay.appendChild(manager);
 let scope='',conversation='',epoch=0,observer=null,busy=false,cursor=null,savePending=null,raf=0,selectedIndex=0,settleTimer=0,saveCard=null,dragStart=null,suppressClickUntil=0;
 const gallery=manager.querySelector('.presets-gallery'),notice=manager.querySelector('.presets-notice'),form=manager.querySelector('form'),more=manager.querySelector('.presets-more'),cards=new Set();
 const stage=manager.querySelector('.presets-stage'),track=manager.querySelector('.presets-track'),saveDialog=manager.querySelector('dialog'),saveStatus=saveDialog.querySelector('.preset-save-status');
 const setNotice=text=>{notice.textContent=text;notice.hidden=!text;};

 const active=()=>manager.classList.contains('open')&&conversation===activeConversationId&&scope===(appearancePanelMode==='global'?'interface':'conversation');
 let presetStore;
 async function records(){
    const storage=presetStore??=await window.openChatStore(preferencesKey+':appearance-presets');
    const [record]=await storage.readOrCreate({id:'local',revision:0,items:[]});
    return {storage,record};
 }
 function dispose(card){
   card.generation=(card.generation||0)+1;
   card.urls?.forEach(url=>URL.revokeObjectURL(url));card.urls=[];
   card.snapshot=null;card.querySelector('.preset-scene')?.remove();
 }
 function close(){if(busy)return;closeSave();epoch++;observer?.disconnect();cards.forEach(dispose);cards.clear();stage.replaceChildren();gallery.scrollTop=0;clearTimeout(settleTimer);manager.classList.remove('open');manager.setAttribute('aria-hidden','true');appearanceCloseSubFocus(manager);cancelAnimationFrame(raf);raf=0;savePending=null;}
 closePresets=close;
 async function localSnapshot(name){
   const data=assetSet(appearancePanelDraft,keys(scope),draftImages);
   return {id:uid(),scope,name,...data,...(scope==='interface'?{icons:cleanIcons(iconDraft)}:{})};
 }
 function hydrate(preset){
   const urls={};
   for(const [id,blob] of Object.entries(preset.assets)){
     if(!(blob instanceof Blob)||!['image/png','image/jpeg','image/webp'].includes(blob.type))throw Error('预设图片不完整');
     urls[id]=URL.createObjectURL(blob);
   }
   return {urls,owned:Object.values(urls)};
 }
 async function paint(card,preset,urls){
   const c=sanitizeChatAppearance({...appearancePanelDraft,...preset.values},false);
   const node=$('appearance-preview').cloneNode(true);
   node.removeAttribute('id');node.classList.add('preset-scene');node.setAttribute('aria-hidden','true');
   node.querySelector('.appearance-icons-preview')?.remove();
   node.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
   node.dataset.activeTab=scope==='interface'?'interface':'bubble';
   node.dataset.panelMode=scope==='interface'?'global':'conversation';
   setInterface(node,c,urls[c.interfaceBackgroundAssetId]);
   node.querySelector('.appearance-interface-preview').dataset.interfacePreview='outer';
   appearanceSetStyleTokens(node,c,{background:urls[c.backgroundAssetId]},true);
   appearanceWallpaperObserver?.unobserve(node);appearanceWallpaperNodes.delete(node);
   node.style.setProperty('--chat-wallpaper-size','cover');
   node.style.setProperty('--chat-preview-wallpaper-position',c.backgroundPositionX+'% '+c.backgroundPositionY+'%');
   card.querySelector('.preset-card-placeholder')?.remove();card.append(node);
 }
 const step=140;
 function motion(){raf=0;if(!manager.classList.contains('open'))return;const height=gallery.clientHeight,cardHeight=Math.max(210,Math.min(380,height*.56)),position=gallery.scrollTop/step;selectedIndex=Math.max(0,Math.min(cards.size-1,Math.round(position)));track.style.height=(height+Math.max(0,cards.size-1)*step)+'px';stage.style.height=height+'px';stage.style.setProperty('--preset-card-height',cardHeight+'px');let i=0;for(const card of cards){const delta=i-position,distance=Math.abs(delta),fold=Math.min(1,distance),offset=Math.sign(delta)*(Math.min(distance,1)*(cardHeight/2+46)+Math.max(0,distance-1)*72),angle=-Math.sign(delta)*fold*66;card.style.transform='translateY(calc(-50% + '+offset+'px)) rotateX('+angle+'deg) scale('+(1-Math.min(distance,4)*.035)+')';card.style.zIndex=String(1000-Math.round(distance*100));card.style.visibility=distance>4?'hidden':'visible';card.dataset.front=String(i===selectedIndex);card.setAttribute('aria-pressed',String(i===selectedIndex));if(card.record){if(distance<3)void fill(card,card.record);else if(distance>4&&(card.snapshot||card.controller))dispose(card);}i++;}}
 function queueMotion(){if(!raf)raf=requestAnimationFrame(motion);}
 function selectCard(index){gallery.scrollTo({top:index*step,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});queueMotion();}
 gallery.addEventListener('scroll',()=>{queueMotion();clearTimeout(settleTimer);settleTimer=setTimeout(()=>{const target=Math.round(gallery.scrollTop/step)*step;if(Math.abs(target-gallery.scrollTop)>1)gallery.scrollTo({top:target,behavior:'smooth'});},140);},{passive:true});
 gallery.addEventListener('touchstart',e=>{dragStart=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;},{passive:true});
 gallery.addEventListener('touchmove',e=>{if(dragStart&&e.touches.length===1&&Math.hypot(e.touches[0].clientX-dragStart.x,e.touches[0].clientY-dragStart.y)>8)suppressClickUntil=performance.now()+450;},{passive:true});
 gallery.addEventListener('keydown',e=>{if(e.target!==gallery)return;if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();selectCard(e.key==='Home'?0:e.key==='End'?cards.size-1:Math.max(0,Math.min(cards.size-1,selectedIndex+(e.key==='ArrowDown'?1:-1))));}});
 const deckResize=new ResizeObserver(queueMotion);deckResize.observe(gallery);
 async function fill(card,record){
   if(card.snapshot||card.loading)return;
   card.loading=true;
   try{
     const hydrated=hydrate(record);card.urls=hydrated.owned;card.snapshot=record;
     await paint(card,record,hydrated.urls);
   }catch{card.snapshot=null;setNotice('无法显示预设图片');}finally{card.loading=false;}
 }
 function addCard(record,current=false){
  const index=cards.size,card=document.createElement('button');card.type='button';card.className='preset-card';card.setAttribute('aria-label',record.name+(current?'，当前效果':'，选中后再次点击应用'));card.innerHTML='<span class="preset-card-placeholder"></span><span class="preset-card-label"></span>';card.querySelector('.preset-card-label').textContent=record.name;card.querySelector('.preset-card-placeholder').textContent=current?'当前效果':'正在读取预览…';cards.add(card);stage.appendChild(card);
  card.addEventListener('click',async()=>{if(busy||performance.now()<suppressClickUntil)return;if(index!==selectedIndex||Math.abs(gallery.scrollTop-index*step)>3){selectCard(index);return;}if(current)return;if(!card.snapshot){await fill(card,record);return;}if(!confirm('确认启用预设“'+record.name+'”？'+(scope==='interface'?'将更新这台设备的界面外观。':'只更新当前聊天的外观。')))return;await applyPreset(card.snapshot);});
  if(!current){card.record=record;}
  else{const currentValues={...appearancePanelDraft};appearanceResolveUrls(currentValues).then(urls=>{if(!manager.classList.contains('open'))return;manager.style.backgroundColor=scope==='interface'?currentValues.interfaceBackgroundColor:currentValues.backgroundColor;manager.style.setProperty('--presets-background','url("'+(scope==='interface'?urls.interfaceBackground:(urls.wallpaper?.url||urls.background))+'")');return paint(card,{name:record.name,values:currentValues},{[currentValues.backgroundAssetId]:urls.background,[currentValues.selfAvatarAssetId]:urls.self,[currentValues.peerAvatarAssetId]:urls.peer,[currentValues.interfaceBackgroundAssetId]:urls.interfaceBackground});}).catch(()=>{});}
  motion();return card;
 }
 async function list(){
   const own=epoch;
   try{
     const {record}=await records();
     if(active()&&own===epoch)for(const item of record.items)if(item.scope===scope)addCard(item);
   }catch{setNotice('读取本机预设失败');}
 }
 openPresets=function(){if(!appearancePanelDraft)return;epoch++;scope=appearancePanelMode==='global'?'interface':'conversation';conversation=activeConversationId;savePending=null;form.hidden=true;manager.classList.add('open');manager.setAttribute('aria-hidden','false');appearanceOpenSubFocus(manager);observer=null;selectedIndex=0;gallery.scrollTop=0;addCard({name:scope==='interface'?'当前界面效果':'当前聊天效果'},true);void list();};
 async function applyPreset(preset){
   if(!active()||preset.scope!==scope)return;
   const fields=keys(scope);
   for(const [id,blob] of Object.entries(preset.assets))draftImages.set(id,blob);
   if(scope==='interface'&&preset.icons){iconDraft=cleanIcons(preset.icons);applyIcons();}
   Object.assign(appearancePanelDraft,pickChatAppearanceFields(sanitizeChatAppearance(preset.values,false),fields));
   close();syncAppearancePanelControls();await applyAppearanceDraft();await saveChatAppearance();
 }
 function closeSave(){if(saveDialog.open){saveDialog.close();appearanceCloseSubFocus(saveDialog);}if(saveCard){dispose(saveCard);saveCard.remove();saveCard=null;}savePending=null;}
 async function openSavePreview(){if(busy||!active()||saveDialog.open)return;busy=true;try{savePending=await localSnapshot('当前外观');if(!active())return;form.hidden=true;form.reset();saveDialog.querySelector('[data-save-confirm]').hidden=false;saveDialog.querySelector('[data-save-question]').hidden=false;saveStatus.textContent='';saveCard=document.createElement('div');saveCard.className='preset-card';saveDialog.querySelector('.preset-save-preview').replaceChildren(saveCard);saveDialog.showModal();appearanceOpenSubFocus(saveDialog);const hydrated=hydrate(savePending);saveCard.urls=hydrated.owned;await paint(saveCard,savePending,hydrated.urls);}catch(error){closeSave();setNotice(error.message||'预览读取失败，请重试。');}finally{busy=false;}}
 manager.querySelector('[data-presets-close]').onclick=close;manager.querySelector('[data-presets-new]').onclick=openSavePreview;more.onclick=()=>list(true);
 saveDialog.querySelector('[data-save-cancel]').onclick=()=>{if(!busy)closeSave();};saveDialog.addEventListener('cancel',e=>{e.preventDefault();if(!busy)closeSave();});saveDialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!busy)closeSave();}},true);
 saveDialog.querySelector('[data-save-confirm]').onclick=()=>{saveDialog.querySelector('[data-save-confirm]').hidden=true;saveDialog.querySelector('[data-save-question]').hidden=true;form.hidden=false;form.querySelector('input').focus();};
 form.addEventListener('submit',async event=>{event.preventDefault();if(busy||!active()||!savePending)return;const name=form.querySelector('input').value.trim();if(!name)return;busy=true;form.querySelector('button').disabled=true;saveStatus.textContent='保存配置和图片到本机…';const own=epoch;
  try{
    const {storage,record}=await records();
    if(own!==epoch||!active())return;
    const saved={...savePending,name};
    await storage.put({...record,items:[...record.items,saved]});
    if(own!==epoch)return;
    closeSave();addCard(saved);selectCard(cards.size-1);setNotice('预设已保存到本机。');
  }
  catch(error){if(own===epoch)saveStatus.textContent=error.message||'保存失败，可以重试。';}finally{busy=false;form.querySelector('button').disabled=false;}
 });
}
initChatAppearance();installLocalPresets();
return {open:openChatAppearance,paint,paintFace,exportStyle};
};
