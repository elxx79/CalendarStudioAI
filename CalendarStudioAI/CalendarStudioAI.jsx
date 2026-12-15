#target illustrator
// Calendar Studio AI 3.2 | Illustrator ExtendScript | UTF-8
(function () {
    var MM=72/25.4, RU="Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь".split(" ");
    var EN="January February March April May June July August September October November December".split(" ");
    var roles=["Год","Месяц","Дни недели","Будни","Выходные","Номера недель","Соседние даты","Особые даты","Праздники","Сокращённые","Субботы"];
    function pad(n){return (n<10?"0":"")+n;}
    function leap(y){return y%4===0 && (y%100!==0 || y%400===0);}
    function days(y,m){return [31,leap(y)?29:28,31,30,31,30,31,31,30,31,30,31][m];}
    // Absolute day 0 = Monday, 1 January 1.
    function jan(y){var n=y-1;return 365*n+Math.floor(n/4)-Math.floor(n/100)+Math.floor(n/400);}
    function start(y,m){var a=jan(y);while(m>0)a+=days(y,--m);return a;}
    function mod(n){return ((n%7)+7)%7;}
    function week1(y){var a=jan(y)+3;return a-mod(a);}
    function weeks(y){return (week1(y+1)-week1(y))/7;}
    function iso(a,y){
        if(a<week1(y))y--;else if(a>=week1(y+1))y++;
        return 1+Math.floor((a-week1(y))/7);
    }
    function month(y,m,sun){
        var a=start(y,m), off=mod(a+(sun?1:0)), n=days(y,m);
        return {first:a-off,off:off,n:n,rows:Math.ceil((n+off)/7),prev:days(y,(m+11)%12)};
    }
    function clean(s){return String(s).replace(/^\s+|\s+$/g,"");}
    function number(s,lo,hi,label,whole){
        var v=Number(clean(s).replace(",","."));
        if(!clean(s)||!isFinite(v)||v<lo||v>hi||(whole&&v!==Math.floor(v)))
            throw Error(label+" — "+(whole?"целое число ":"")+"от "+lo+" до "+hi+".");
        return v;
    }
    function hex(s){
        s=clean(s).replace(/^#/,"");
        if(!/^[a-f0-9]{6}$/i.test(s))throw Error("Укажите цвет в формате #RRGGBB. Проверьте значение «"+s+"».");
        return s;
    }
    function special(s,y){
        var a=clean(s).split(/[,;\s]+/),res={},i,b;
        for(i=0;i<a.length;i++)if(a[i]){
            b=/^(\d{1,2})\.(\d{1,2})$/.exec(a[i]);
            if(!b||+b[2]<1||+b[2]>12||+b[1]<1||+b[1]>days(y,+b[2]-1))
                throw Error("Проверьте дату "+a[i]+" для "+y+" года. Формат ДД.ММ.");
            res[(+b[2]-1)+"-"+(+b[1])]=true;
        }
        return res;
    }
    // Federal five-day week. Resolutions 1335 (2025), 1466 (2026), 1187 (2027).
    // https://www.consultant.ru/law/ref/calendar/proizvodstvennye/2027/
    var rf={
        "2025":["02.05 08.05 13.06 03.11 31.12","07.03 30.04 11.06 01.11"],
        "2026":["09.01 09.03 11.05 31.12","30.04 08.05 11.06 03.11"],
        "2027":["22.02 03.05 10.05 14.06 05.11 31.12","20.02 30.04 11.06 03.11"]
    };
    function workMap(y){
        if(!rf[y])return null;
        var map={};
        function assign(dates,v){
            var obj=special(dates,y);
            for(var k in obj)if(obj.hasOwnProperty(k))map[k]=v;
        }
        assign("01.01 02.01 03.01 04.01 05.01 06.01 07.01 08.01 23.02 08.03 01.05 09.05 12.06 04.11",8);
        assign(rf[y][0],4);assign(rf[y][1],9);
        return map;
    }
    function parseDays(text){
        var rows=text.split(/\r\n|\r|\n/),result={},kinds={"П":8,"В":4,"Р":3,"С":9,"H":8,"O":4,"W":3,"S":9};
        for(var j=0;j<rows.length;j++){
            var str=clean(rows[j]);if(!str||str.charAt(0)==="#")continue;
            var a=/^(\d{4})-(\d{2})-(\d{2})\s*[;,]\s*([ПВРСHOWS])$/i.exec(str);
            if(!a||+a[1]<1||+a[2]<1||+a[2]>12||+a[3]<1||+a[3]>days(+a[1],+a[2]-1))
                throw Error("Строка "+(j+1)+" • ожидается ГГГГ-ММ-ДД;код");
            if(!result[+a[1]])result[+a[1]]={};
            result[+a[1]][(+a[2]-1)+"-"+(+a[3])]=kinds[a[4].toUpperCase()];
        }
        return result;
    }
    function dayStyle(s,y,m,day,wd){
        var key=m+"-"+day;
        if(s.manual&&s.manual[y]&&s.manual[y][key])return s.manual[y][key];
        if(y===s.year&&s.mark[key])return 7;
        if(s.workMode&&s.custom[y]&&s.custom[y][key])return s.custom[y][key];
        if(s.workMode===1&&s.federal[y]&&s.federal[y][key])return s.federal[y][key];
        var off=s.workMode===1?wd>=5:s["wd"+wd];
        return off?(s.saturday&&wd===5?10:4):3;
    }
    function eventMap(str){
        var result={},rows=str.replace(/^\uFEFF/,"").replace(/\r?\n[ \t]/g,"").split(/\r\n|\n|\r/);
        var ics=/BEGIN:VCALENDAR/i.test(str),date="",title="",annual=false;
        function add(d,t){
            var parts=d.split("-"),n=+parts.pop(),m=+parts.pop(),y=parts.length?+parts[0]:2000;
            if(!y||m<1||m>12||n<1||n>days(y,m-1)||!clean(t))throw Error("Проверьте событие "+d);
            result[d]=(result[d]?result[d]+" · ":"")+clean(t);
        }
        for(var j=0;j<rows.length;j++){
            var line=clean(rows[j]),a;
            if(!line||line.charAt(0)==="#")continue;
            if(!ics){
                a=/^((?:\d{4}-)?\d\d-\d\d)[;,](.+)$/.exec(line);
                if(!a)throw Error("События • проверьте строку "+(j+1));add(a[1],a[2]);
            }else if(line==="BEGIN:VEVENT"){date="";title="";annual=false;}
            else if((a=/^DTSTART[^:]*:(\d{4})(\d\d)(\d\d)/i.exec(line)))date=a[1]+"-"+a[2]+"-"+a[3];
            else if(/^SUMMARY[:;]/i.test(line))title=line.slice(line.indexOf(":")+1).replace(/\\[,;]/g,function(v){return v.substr(1);}).replace(/\\n/gi," ");
            else if(/^RRULE.*FREQ=YEARLY/i.test(line))annual=true;
            else if(line==="END:VEVENT"&&date&&title)add(annual?date.substr(5):date,title);
        }
        return result;
    }
    function feast(m,n){
        if(m===0&&n<=8)return n===7?"Рождество":"Новый год";
        var lookup={"2-23":"День защитника Отечества","3-8":"Международный женский день","5-1":"Праздник Весны и Труда","5-9":"День Победы","6-12":"День России","11-4":"День народного единства"};
        return lookup[(m+1)+"-"+n]||"";
    }
    function extraText(s,y,m,n){
        var list=[],key=pad(m+1)+"-"+pad(n),a=start(y,m)+n-1,no=a-jan(y)+1;
        if(s.ordinal)list.push("№"+no);
        if(s.remain)list.push("−"+(jan(y+1)-a-1));
        if(s.moon){
            var cycle=(a-start(2000,0)-5.76)/29.53058885,near=Math.round(cycle*4);
            if(Math.abs(cycle*4-near)<2/29.53058885)list.push(["Новол.","I четв.","Полнол.","III четв."][((near%4)+4)%4]);
        }
        if(s.sampleEvents&&m===8&&n>=15&&n<=21&&mod(a)===6)list.push("День работников леса");
        if(s.official&&feast(m,n))list.push(feast(m,n));
        if(s.events[key])list.push(s.events[key]);
        var full=("0000"+y).slice(-4)+"-"+key;
        if(s.events[full])list.push(s.events[full]);
        return list.join(" · ");
    }
    function statistics(s,y,m){
        var w=0,reduced=0,local={},k;
        for(k in s)if(s.hasOwnProperty(k))local[k]=s[k];local.mark={};
        for(var j=1;j<=days(y,m);j++){
            var v=dayStyle(local,y,m,j,mod(start(y,m)+j-1));
            if(v===3||v===9)w++;
            if(v===9)reduced++;
        }
        return w+" раб. дн. / "+(Math.round((w*s.hours/5-reduced)*100)/100)+" ч";
    }
    var fonts=[],byName={},i,f;
    for(i=0;i<app.textFonts.length;i++){
        try{f=app.textFonts[i];var nm=f.name;
            if(nm&&!byName["_"+nm]){fonts.push(nm);byName["_"+nm]=f;}
        }catch(ignore){}
    }
    if(!fonts.length){alert("Illustrator не предоставил список шрифтов.");return;}
    fonts.sort();
    function pick(names){
        for(var j=0;j<names.length;j++)if(byName["_"+names[j]])return names[j];
        return fonts[0];
    }
    var regular=pick(["ArialMT","Arial","MyriadPro-Regular","DejaVuSans","Roboto-Regular"]);
    var bold=pick(["Arial-BoldMT","Arial-Bold","MyriadPro-Bold","DejaVuSans-Bold","Roboto-Bold",regular]);
    function chooseFont(current){
        var d=new Window("dialog","Выберите начертание");d.add("statictext",undefined,"Поиск по названию • до 400 совпадений");var q=d.add("edittext",undefined,"");
        q.helpTip="Поиск по названию шрифта, например Arial или Bold";
        q.preferredSize.width=350;
        var list=d.add("listbox",undefined,[]);list.preferredSize=[350,320];
        var sample=d.add("statictext",undefined,"Январь • Пн 23/30 • 2027");sample.preferredSize=[350,44];
        list.onChange=function(){if(list.selection)try{
            var f=byName["_"+list.selection.text];sample.graphics.font=ScriptUI.newFont(f.family,/bold/i.test(f.name)?"BOLD":"REGULAR",20);
        }catch(e){}};
        var bar=d.add("group"),ok=bar.add("button",undefined,"Выбрать",{name:"ok"});
        bar.add("button",undefined,"Отмена",{name:"cancel"});
        function filter(){
            var key=q.text.toLowerCase(),n=0,sel=0,j;
            list.removeAll();
            if(current.toLowerCase().indexOf(key)>=0){list.add("item",current);n++;}
            for(j=0;j<fonts.length&&n<400;j++)if(fonts[j]!==current&&fonts[j].toLowerCase().indexOf(key)>=0){
                list.add("item",fonts[j]);n++;
            }
            if(n)list.selection=sel;
            ok.enabled=n>0;
        }
        q.onChanging=filter;filter();list.onDoubleClick=function(){if(list.selection)d.close(1);};
        d.onShow=function(){q.active=true;};
        return d.show()===1&&list.selection?list.selection.text:current;
    }
    var doc=app.documents.length?app.activeDocument:null;
    var file=new File(Folder.userData.fsName+"/CalendarGrid_AI_v1.txt"),prefs={},controls={};
    function readPrefs(){
        try{
            file.encoding="UTF-8";
            if(file.exists&&file.open("r")){
                while(!file.eof){var line=file.readln(),p=line.indexOf("=");
                    if(p>0)prefs[line.substring(0,p)]=decodeURIComponent(line.substring(p+1));}
            }
        }catch(e){}finally{if(file.opened)file.close();}
    }
    function savePrefs(){
        try{
            file.encoding="UTF-8";
            if(!file.open("w"))throw Error(file.error);
            for(var k in prefs)if(prefs.hasOwnProperty(k))
                if(!file.writeln(k+"="+encodeURIComponent(prefs[k])))throw Error(file.error);
        }catch(e){alert("Календарь создан, но настройки сохранить не удалось.\n"+e);}
        finally{if(file.opened)file.close();}
    }
    var legacy=file;
    file=new File(Folder.userData.fsName+"/CalendarGrid_AI_v2.txt");
    var oldPrefs=file;file=new File(Folder.userData.fsName+"/CalendarStudioAI_v3.txt");
    if(!file.exists&&oldPrefs.exists)legacy=oldPrefs;
    if(!file.exists&&legacy.exists){
        var currentFile=file;file=legacy;readPrefs();file=currentFile;
    }else readPrefs();
    function decodeNote(str){
        var rows=String(str).split("|"),obj={},kv;
        if(rows.shift()!=="CSA3")return null;
        var rect=rows.shift().split(",");
        if(rect.length!==6)return null;
        for(var j=0;j<6;j++){rect[j]=Number(rect[j]);if(!isFinite(rect[j]))return null;}
        for(j=0;j<rows.length;j++){
            kv=rows[j].split("=");
            if(kv.length===2&&/^[a-zA-Z][a-zA-Z0-9]*$/.test(kv[0])&&kv[0]!=="constructor")obj[kv[0]]=decodeURIComponent(kv[1]);
        }
        if(!obj.year)return null;
        return {rect:rect,prefs:obj};
    }
    function selectedCalendar(){
        if(!doc||!doc.selection||doc.selection.length!==1)return null;
        var found=doc.selection[0],counter=0;
        try{
            while(found&&counter++<32){
                if(found.typename==="GroupItem"&&String(found.note).indexOf("CSA3|")===0){
                    var data=decodeNote(found.note);
                    if(data){data.group=found;return data;}
                }
                found=found.parent;
            }
        }catch(ignore){}
        return null;
    }
    prefs.output="0";prefs.outline="false";
    var selectedData=selectedCalendar();
    if(selectedData){
        var keepLocal=prefs;
        prefs=selectedData.prefs;
        prefs.output="0";prefs.outline="false";prefs.target="0";prefs.outDir=keepLocal.outDir||"";
        prefs.exceptions="";prefs.eventPath="";prefs.logo="";
        if(prefs.insert==="3")prefs.insert="0";
    }
    function savedArea(){
        var old=app.coordinateSystem;
        try{
            app.coordinateSystem=CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
            var b=selectedData.group.geometricBounds,r=selectedData.rect;
            var x=r[0]+b[0]-r[4],top=r[1]+b[1]-r[5];
            return [x,top,x+r[2],top-r[3]];
        }finally{app.coordinateSystem=old;}
    }
    var startup=-1;
    try{if(typeof $.global.CSA_template==="number")startup=$.global.CSA_template;}catch(ignore){}
    var lastDeck=0,lastPro=0,lastTab=0,lastExample=-1,lastPreset=-1;
    // A closed ScriptUI dialog can lose its child windows on Windows.
    // Rebuild it on every return. Only plain settings survive a preview.
    function session(){
    controls={};
    var defaults={};
    var menus={},checks={};
    function value(k){
        var c=controls[k],choices=menus[k];
        if(choices){
            var selected=c.selection,idx=selected?Number(selected.index):-1;
            if(idx>=0&&idx<choices.length&&idx===Math.floor(idx))return idx;
            if(selected)for(var j=0;j<choices.length;j++)if(choices[j]===selected.text)return j;
            throw Error("Выберите значение в списке «"+choices[0]+"…».");
        }
        if(checks[k])return !!c.value;
        return c.text;
    }
    function row(parent){var g=parent.add("group");g.alignChildren=["left","center"];return g;}
    function label(g,t,w){var c=g.add("statictext",undefined,t);if(w)c.preferredSize.width=w;return c;}
    // Keep keyboard and mouse increments identical. Some ScriptUI hosts do
    // not dispatch wheel events. The optional Windows helper sends Up/Down.
    function stepControl(c,k,host,change){
        var limits={year:[1,9999],width:[10,5000],height:[10,5000],margin:[0,2500],gx:[0,2500],gy:[0,2500],
            weight:[0.01,100],borderWeight:[0.01,100],pairSize:[10,150],pairShift:[0,60],opacity:[0,100],
            ruleLength:[1,100],ruleOffset:[-500,500],boost:[50,300],hours:[5,100],diam:[0.1,100],
            bleed:[0,25],minPt:[0,200],cmyk:[0,100]};
        var integral=/^(year|kern\d+|trackDay|trackMonth)$/.test(k);
        var bounds=limits[k]||(/^base\d+$/.test(k)?[-500,500]:/^s[xy]\d+$/.test(k)?[10,500]:
            /^size\d+$/.test(k)?[0,1296]:integral?[-1000,5000]:[0,5000]);
        var normalTitle=host.text;
        c.onActivate=function(){
            if(!host.csaTitle)host.csaTitle=normalTitle;
            host.csaNumber=c;host.text="Calendar Studio AI 3.2 [#]  /  "+(k==="cmyk"?"CMYK":"Illustrator");
        };
        c.onDeactivate=function(){if(host.csaNumber===c){host.csaNumber=null;host.text=host.csaTitle||normalTitle;}};
        try{c.addEventListener("focus",c.onActivate,true);}catch(ignore){}
        try{c.addEventListener("blur",c.onDeactivate,true);}catch(ignore){}
        try{c.addEventListener("mousedown",c.onActivate,true);}catch(ignore){}
        function move(dir,e){
            if(!c.enabled&&c.enabled!==undefined)return;
            var raw=clean(c.text),v=Number(raw.replace(",","."));
            if(!isFinite(v))return;
            var shift=e.shiftKey;
            if(shift===undefined)try{shift=ScriptUI.environment.keyboardState.shiftKey;}catch(ignore){}
            var step=shift&&!integral?0.1:1;
            var newValue=pct(Math.max(bounds[0],Math.min(bounds[1],v+dir*step)));
            if(integral)newValue=Math.round(newValue);
            if(e.preventDefault)e.preventDefault();
            if(e.stopPropagation)e.stopPropagation();
            var out=String(newValue);
            if(raw.indexOf(",")>=0)out=out.replace(".",",");
            if(out!==c.text){c.text=out;change();}
        }
        function key(e){
            var name=e.keyName||e.key||"";
            if(e.altKey||e.ctrlKey||e.metaKey)return;
            if(name==="Up"||name==="ArrowUp"||e.keyCode===38)move(1,e);
            if(name==="Down"||name==="ArrowDown"||e.keyCode===40)move(-1,e);
        }
        function wheel(e){
            var delta=e.wheelDeltaY||e.wheelDelta||-e.deltaY||-e.detail;
            if(delta&&isFinite(delta))move(delta>0?1:-1,e);
        }
        try{c.addEventListener("keydown",key,true);}catch(ignore){}
        var types=["wheel","mousewheel","DOMMouseScroll"];
        for(var j=0;j<types.length;j++)try{c.addEventListener(types[j],wheel,true);}catch(ignore){}
    }
    function edit(g,k,t,w){
        defaults[k]=String(t);
        var c=g.add("edittext",undefined,prefs[k]!==undefined?prefs[k]:String(t));
        if(/^-?\d+(?:[.,]\d+)?$/.test(String(t))||/^kern\d+$/.test(k))
            stepControl(c,k,win,function(){refresh();});
        c.preferredSize.width=w||65;return controls[k]=c;
    }
    // Keep CMYK process values independent of the RGB preview.
    function channels(text){
        var a=String(text).split(";"),j;
        if(a.length===4){
            for(j=0;j<4;j++)a[j]=number(a[j],0,100,"CMYK");
            return a;
        }
        var h=hex(text);
        return toCMYK([parseInt(h.substr(0,2),16),parseInt(h.substr(2,2),16),parseInt(h.substr(4,2),16)]);
    }
    function toCMYK(a){
        var peak=Math.max(a[0],a[1],a[2]);
        if(peak===0)return [0,0,0,100];
        if(a[0]===a[1]&&a[1]===a[2])return [0,0,0,100-100*peak/255];
        try{
            var b=app.convertSampleColor(ImageColorSpace.RGB,a,ImageColorSpace.CMYK,ColorConvertPurpose.defaultpurpose);
            if(b&&b.length===4)return [b[0],b[1],b[2],b[3]];
        }catch(ignore){}
        return [100-100*a[0]/peak,100-100*a[1]/peak,100-100*a[2]/peak,100-100*peak/255];
    }
    function previewRGB(a){
        var k=1-a[3]/100;
        try{
            var b=app.convertSampleColor(ImageColorSpace.CMYK,a,ImageColorSpace.RGB,ColorConvertPurpose.defaultpurpose);
            if(b&&b.length===3)return [b[0]/255,b[1]/255,b[2]/255,1];
        }catch(ignore){}
        return [(1-a[0]/100)*k,(1-a[1]/100)*k,(1-a[2]/100)*k,1];
    }
    function paint(panel,a){
        var gr=panel.graphics;
        gr.backgroundColor=gr.newBrush(gr.BrushType.SOLID_COLOR,previewRGB(a));
    }
    function pct(n){return Math.round(n*1000)/1000;}
    function describe(a){return "C "+pct(a[0])+"   M "+pct(a[1])+"   Y "+pct(a[2])+"   K "+pct(a[3]);}
    var libraryColors=null;
    function processColors(){
        if(libraryColors!==null)return libraryColors;
        var entries=[],j,c,a,sw;
        if(doc&&doc.swatches)for(j=0;j<doc.swatches.length;j++){
            try{
                sw=doc.swatches[j];c=sw.color;
                if(c.typename==="CMYKColor")a=[c.cyan,c.magenta,c.yellow,c.black];
                else if(c.typename==="RGBColor")a=toCMYK([c.red,c.green,c.blue]);
                else if(c.typename==="GrayColor")a=[0,0,0,c.gray];
                else continue;
                entries.push({name:sw.name,a:channels(a.join(";"))});
            }catch(ignore){}
        }
        libraryColors=entries;
        return entries;
    }
    function palette(title,original){
        var d=new Window("dialog","Цвет CMYK • "+title);
        d.alignChildren="fill";d.spacing=10;
        var nativeColors=processColors(),basic=[],j;
        var presets=[[0,0,0,0],[0,0,0,15],[0,0,0,30],[0,0,0,50],[0,0,0,75],[0,0,0,100],
            [100,0,0,0],[0,100,0,0],[0,0,100,0],[0,100,100,0],[100,0,100,0],[100,100,0,0],
            [90,65,35,35],[85,40,0,0],[65,0,20,0],[90,15,55,10],[55,0,90,0],[20,0,85,0],
            [0,20,100,0],[0,65,100,0],[0,90,75,0],[10,100,55,20],[55,90,0,0],[75,65,0,0]];
        for(j=0;j<presets.length;j++)basic.push({name:"CMYK",a:presets[j]});
        var bar=row(d),source=bar.add("dropdownlist",undefined,["Базовые цвета","Образцы документа ("+nativeColors.length+")"]);
        source.preferredSize.width=201;source.selection=nativeColors.length?1:0;source.enabled=nativeColors.length>0;
        var prev=bar.add("button",undefined,"‹"),pageText=label(bar,"",56),next=bar.add("button",undefined,"›");
        prev.preferredSize=next.preferredSize=[32,24];
        var tiles=[],page=0,items=basic,sliders=[],fields=[],busy=false,active=original.slice(0),accepted=null;
        function tile(parent,n){
            var box=parent.add("panel");box.preferredSize=[26,23];tiles.push(box);
            box.addEventListener("click",function(){
                var entry=items[page*24+n];if(entry)loadColor(entry.a);
            });
        }
        for(j=0;j<24;j++){
            if(j%12===0){var strip=row(d);strip.spacing=4;}
            tile(strip,j);
        }
        function showPage(){
            items=source.selection.index===1?nativeColors:basic;
            var count=Math.max(1,Math.ceil(items.length/24));
            page=Math.max(0,Math.min(page,count-1));
            pageText.text=(page+1)+" / "+count;
            prev.enabled=page>0;next.enabled=page<count-1;
            for(var n=0;n<24;n++){
                var entry=items[page*24+n],tileBox=tiles[n];
                tileBox.visible=!!entry;
                if(entry){paint(tileBox,entry.a);tileBox.helpTip=entry.name+"\n"+describe(entry.a);}
            }
        }
        source.onChange=function(){page=0;showPage();};
        prev.onClick=function(){page--;showPage();};next.onClick=function(){page++;showPage();};
        var pair=row(d);label(pair,"Было");var old=pair.add("panel");label(pair,"Стало");var now=pair.add("panel");
        old.preferredSize=now.preferredSize=[120,35];paint(old,original);
        old.helpTip="Вернуть исходный цвет";old.addEventListener("click",function(){loadColor(original);});
        function loadColor(a){
            busy=true;active=a.slice(0);
            for(var n=0;n<4;n++){fields[n].text=String(pct(a[n]));sliders[n].value=a[n];}
            paint(now,active);busy=false;
        }
        function channel(n){
            var r=row(d);label(r,"CMYK".charAt(n),18);
            var slide=r.add("slider",undefined,0,0,100),field=r.add("edittext",undefined,"0");
            slide.preferredSize.width=232;field.preferredSize.width=60;label(r,"%");
            sliders.push(slide);fields.push(field);
            slide.onChanging=slide.onChange=function(){
                if(busy)return;
                busy=true;active[n]=Math.round(slide.value);field.text=String(active[n]);paint(now,active);busy=false;
            };
            stepControl(field,"cmyk",d,function(){field.onChanging();});
            field.onChanging=function(){
                if(busy)return;
                var v=Number(clean(field.text).replace(",","."));
                if(isFinite(v)&&v>=0&&v<=100){
                    busy=true;active[n]=v;slide.value=v;paint(now,active);busy=false;
                }
            };
        }
        for(j=0;j<4;j++)channel(j);
        var buttons=row(d);buttons.alignment="right";
        var apply=buttons.add("button",undefined,"Применить",{name:"ok"});
        buttons.add("button",undefined,"Отмена",{name:"cancel"});
        apply.onClick=function(){
            try{
                var result=[];
                for(var n=0;n<4;n++){
                    var v=number(fields[n].text,0,100,"Канал "+"CMYK".charAt(n));
                    result.push(v===pct(active[n])?active[n]:v);
                }
                accepted=result;d.close(1);
            }catch(e){alert(e.message);}
        };
        showPage();loadColor(original);
        return d.show()===1?accepted:null;
    }
    function swatch(parent,key,initial,title){
        var state={type:"color",text:"#"+initial};
        try{if(prefs[key]){channels(prefs[key]);state.text=prefs[key];}}catch(ignore){}
        defaults[key]="#"+initial;state.hostPanel=parent;controls[key]=state;
        var strip=row(parent);strip.spacing=3;
        var sample=strip.add("panel"),button=strip.add("button",undefined,"…");
        sample.preferredSize=[55,23];button.preferredSize=[29,24];
        function updateColor(){
            var a=channels(state.text);
            paint(sample,a);
            button.helpTip=sample.helpTip=title+"\n"+describe(a);
        }
        function selectColor(){
            var chosen=palette(title,channels(state.text));
            if(chosen){state.text=chosen.join(";");updateColor();updateSketch();}
        }
        sample.addEventListener("click",selectColor);
        state.repaint=updateColor;button.onClick=selectColor;
        updateColor();
    }
    function menu(g,k,a,n,w){
        var c=g.add("dropdownlist",undefined,a),idx=Number(prefs[k]);
        defaults[k]=n;menus[k]=a; c.selection=idx>=0&&idx<a.length&&idx===Math.floor(idx)?idx:n;c.preferredSize.width=w||155;return controls[k]=c;
    }
    function check(g,k,t,v){
        defaults[k]=v;checks[k]=true;var c=g.add("checkbox",undefined,t);c.value=prefs[k]!==undefined?prefs[k]==="true":v;return controls[k]=c;
    }
    var win=new Window("dialog","Calendar Studio AI 3.2  /  Illustrator");win.spacing=7;win.margins=12;
    win.alignChildren="fill";
    var top=row(win);label(top,"Год");
    var year=edit(top,"year",new Date().getFullYear()+1,68);
    label(top,"С");var from=menu(top,"from",RU,0,124);label(top,"по");var to=menu(top,"to",RU,11,124);
    var typeRow=row(win);
    label(typeRow,"Вид");
    var kindList=menu(typeRow,"kind",["Обычная сетка","Квартальный • три месяца","Планинг для записей","Линейный","Вертикальный","Годовая таблица","Финансовый","Мини-календарь"],0,225);
    check(typeRow,"separate","Каждый месяц на отдельном листе",false);
    var info=label(win,"",540);
    // Presets are plain key/value data. Never execute imported text.
    function readText(f){
        f.encoding="UTF-8";
        if(!f.open("r"))throw Error("Не удалось открыть "+f.fsName);
        try{return f.read().replace(/^\uFEFF/,"");}finally{f.close();}
    }
    function writeText(f,str){
        f.encoding="UTF-8";
        if(!f.open("w"))throw Error("Не удалось записать "+f.fsName);
        try{if(!f.write(str))throw Error(f.error);}finally{f.close();}
    }
    var presetsFolder=new Folder(Folder.userData.fsName+"/CalendarGrid_Templates");
    function transferable(k){return controls.hasOwnProperty(k)&&k!=="year"&&k!=="special"&&k!=="exceptions"&&k!=="manual"&&!/^(eventPath|logo|output|outDir|outline)$/.test(k);}
    function serialize(){
        var out=["CalendarGrid/1"],k;
        for(k in controls)if(transferable(k))out.push(k+"="+encodeURIComponent(value(k)));
        return out.join("\n");
    }
    function applyTemplate(str){
        var rows=str.split(/\r\n|\n|\r/),data={},j,k,v,pos,missing=[];
        if(rows[0]!=="CalendarGrid/1")throw Error("Выберите шаблон CalendarGrid.");
        for(j=1;j<rows.length;j++){
            pos=rows[j].indexOf("=");k=rows[j].substring(0,pos);
            if(pos<1||!transferable(k))continue;
            v=decodeURIComponent(rows[j].substring(pos+1));
            if(menus[k])v=number(v,0,menus[k].length-1,k,true);
            else if(checks[k])v=v==="true";
            else if(controls[k].type==="color")channels(v);
            else if(/^font\d+$/.test(k)&&!byName["_"+v]){missing.push(v);continue;}
            data[k]=v;
        }
        loading=true;
        try{
            for(k in data)if(data.hasOwnProperty(k)){
                if(menus[k])controls[k].selection=data[k];
                else if(checks[k])controls[k].value=data[k];
                else {controls[k].text=data[k];if(controls[k].repaint)controls[k].repaint();}
            }
            if(!doc&&(value("target")===0||value("target")===3))target.selection=2;
        }finally{loading=false;}
        refresh();
        if(missing.length)alert("Для отсутствующих шрифтов оставлен текущий выбор.\n"+missing.join(", "));
    }
    // Each factory preset starts from the same layout, preserving the user's
    // calendar, chosen language and installed typefaces.
    var ready=[
        ["Настенный • A3, 3 × 4",{format:2,margin:12,gx:7,gy:8,monthBg:true,monthBgInk:"#DDEAF6",align:1}],
        ["Год на листе • A4, 4 × 3",{format:1,cols:3,margin:8,gx:5,gy:5,upper:true,grid:0,daysBg:true}],
        ["Карманный • 100 × 70 мм",{format:4,width:100,height:70,cols:3,margin:2,gx:1,gy:1,numbers:false,adj:false,grid:0,abbr:4,weight:0.2}],
        ["Квартальный • 297 × 420 мм",{kind:1,format:2,title:false,yearMonth:true,margin:10,gy:7,monthBg:true,daysBg:true,weekBg:true,border:true}],
        ["Перекидной • A4, 12 листов",{separate:true,title:false,yearMonth:true,monthBg:true,align:1,weekBg:true,grid:2,margin:12,compact:false}],
        ["Домик • 210 × 100 мм, 12 листов",{separate:true,format:4,width:210,height:100,margin:5,title:false,yearMonth:true,numbers:false,upper:true,daysBg:true,abbr:4}],
        ["Планинг • A4, 12 листов",{kind:2,separate:true,format:1,margin:9,title:false,yearMonth:true,grid:3,adj:false,align:1,daysBg:true,weekBg:true,compact:false}],
        ["Линейный • A3",{kind:3,format:3,grid:3,gy:1}],
        ["Вертикальный • А3",{kind:4,format:3,grid:3,gx:1}],
        ["Таблица • 12 × 31",{kind:5,format:3,gy:0}],
        ["Финансовый • A3",{kind:6,format:2,quarterTag:true}],
        ["Мини • месяц + два",{kind:7,format:0,separate:true,mini:true}]
    ];
    function readyTemplate(index){
        var base={from:0,to:11,kind:0,separate:false,target:2,format:0,width:210,height:297,cols:2,margin:10,gx:5,gy:6,
            title:true,yearMonth:false,grid:1,weight:0.4,line:"#BBCBD7",compact:true,align:0,gapMonth:0,gapWeek:0,
            cellW:0,cellH:0,pairSize:78,pairShift:20,trackMonth:0,trackDay:0,ruleLength:100,ruleOffset:0,
            fit:true,abbr:3,upper:false,numbers:true,total:false,adj:true,zero:false,accent:true,
            monthBg:false,daysBg:false,stripes:false,weekBg:false,border:false,badge:0,radius:1,borderWeight:0.5,
            monthBgInk:"#D8E9F7",daysBgInk:"#EAF1F8",stripesInk:"#F3F6F9",weekBgInk:"#FFF0EC",borderInk:"#B4C4D5"};
        base.mini=false;base.quarterTag=false;base.perpetual=false;base.extent=0;base.insert=0;base.ad=0;base.spring=0;base.qPaint=false;var changes=ready[index][1],parts=["CalendarGrid/1"],key;
        for(var j=0;j<roles.length;j++){base["size"+j]=0;base["color"+j]="#"+colors[j];}
        for(key in changes)if(changes.hasOwnProperty(key))base[key]=changes[key];
        for(key in base)if(base.hasOwnProperty(key))parts.push(key+"="+encodeURIComponent(base[key]));
        return parts.join("\n");
    }
    var loading=false,presetFiles=[],presetBar=row(win);
    label(presetBar,"Шаблон");
    var presetList=presetBar.add("dropdownlist",undefined,[]);presetList.preferredSize.width=298;
    function reloadPresets(selected){
        presetFiles=presetsFolder.exists?presetsFolder.getFiles("*.cgrid"):[];
        presetList.removeAll();
        var index=0;
        for(var b=0;b<ready.length;b++)presetList.add("item",ready[b][0]);
        for(var j=0;j<presetFiles.length;j++){
            var name=File.decode(presetFiles[j].name).replace(/\.cgrid$/i,"");
            presetList.add("item","Мои • "+name);
            if(name===selected)index=ready.length+j;
        }
        presetList.selection=index;
    }
    function action(bar,title,fn,width){
        var btn=bar.add("button",undefined,title);
        if(width)btn.preferredSize.width=width;
        btn.onClick=function(){try{fn();}catch(e){alert(e.message);}};
        return btn;
    }
    function chosenFile(){
        if(!presetList.selection)throw Error("Сначала сохраните или импортируйте шаблон.");
        if(presetList.selection.index<ready.length)throw Error("Встроенный шаблон нельзя удалить. Для своей версии нажмите «Сохранить…».");
        return presetFiles[presetList.selection.index-ready.length];
    }
    function saveNamed(){
        var name=prompt("Имя шаблона оформления","Мой календарь");
        if(name===null)return;
        name=clean(name);
        if(!name||name.length>75||/[\\\/:*?"<>|%\x00-\x1f]/.test(name)||/[. ]$/.test(name))throw Error("Укажите простое имя без спецсимволов.");
        if(!presetsFolder.exists&&!presetsFolder.create())throw Error("Не удалось создать папку шаблонов.");
        var f=new File(presetsFolder.fsName+"/"+name+".cgrid");
        if(f.exists&&!confirm("Заменить шаблон «"+name+"»?"))return;
        writeText(f,serialize());reloadPresets(name);
    }
    action(presetBar,"Загрузить",function(){
        var n=presetList.selection.index;
        applyTemplate(n<ready.length?readyTemplate(n):readText(chosenFile()));
    },86);
    action(presetBar,"Сохранить…",saveNamed,97);
    action(presetBar,"Удалить",function(){
        var f=chosenFile();
        if(confirm("Удалить шаблон «"+presetList.selection.text+"»?")){
            if(!f.remove())throw Error("Шаблон не удалён.");reloadPresets();
        }
    },75);
    reloadPresets();
    if(lastPreset>=0&&lastPreset<ready.length+presetFiles.length)presetList.selection=lastPreset;
    function selectionBounds(){
        if(!doc||!doc.selection||doc.selection.length!==1)return null;
        var item=doc.selection[0];
        if(!item||item.typename!=="PathItem"||!item.closed)return null;
        return item.geometricBounds;
    }
    function boundsFor(t){
        var old=app.coordinateSystem;
        try{
            app.coordinateSystem=CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
            var rect=t===3?selectionBounds():doc.artboards[doc.artboards.getActiveArtboardIndex()].artboardRect;
            if(!rect)throw Error("Перед запуском выделите один замкнутый контур, например прямоугольник.");
            return [Number(rect[0]),Number(rect[1]),Number(rect[2]),Number(rect[3])];
        }finally{app.coordinateSystem=old;}
    }
    var mainRow=row(win);mainRow.alignChildren=["left","top"];mainRow.spacing=14;
    var stack=mainRow.add("group");stack.orientation="stack";
    var tabs=stack.add("tabbedpanel");tabs.preferredSize=[590,421];
    function tab(t){var g=tabs.add("tab",undefined,t);g.alignChildren="left";g.margins=12;g.spacing=8;return g;}
    var layout=tab("Макет"),styles=tab("Шрифты"),dates=tab("Неделя");
    var g=row(layout);label(g,"Разместить",125);
    var target=menu(g,"target",["На активной монтажной области","В новом документе RGB","В новом документе CMYK","В границах выделенного контура"],doc?0:2,315);
    if(!doc&&(value("target")===0||value("target")===3))target.selection=2;
    g=row(layout);label(g,"Формат",125);
    var format=menu(g,"format",["A4 • книжный","A4 • альбомный","A3 • книжный","A3 • альбомный","Свой размер"],0,205);
    var dims=row(layout);label(dims,"Ширина, мм",125);edit(dims,"width",210);label(dims,"Высота, мм");edit(dims,"height",297);
    g=row(layout);label(g,"Столбцы",125);var cols=menu(g,"cols","1 2 3 4 5 6 7 8 9 10 11 12".split(" "),2,65);
    label(g,"Поля, мм");edit(g,"margin",10);
    g=row(layout);label(g,"Интервалы, мм",125);edit(g,"gx",5);label(g,"по горизонтали");edit(g,"gy",6);label(g,"по вертикали");
    g=row(layout);check(g,"title","Заголовок года",true);check(g,"yearMonth","Год рядом с месяцем",false);
    g=row(layout);label(g,"Линии",125);menu(g,"grid",["Без линий","Под днями недели","По горизонтали","Все ячейки"],1,180);
    g=row(layout);label(g,"Толщина, пт",125);edit(g,"weight","0,4");label(g,"Цвет линий");swatch(g,"line","C9D4DF","Линии сетки");
    check(layout,"compact","До 5 строк • объединять даты шестой недели (23/30, 24/31)",true);
    label(layout,"Для сохранения значений CMYK выберите документ CMYK.");
    g=row(styles);label(g,"Элемент",112);label(g,"Шрифт и начертание",209);label(g,"Пт",52);label(g,"Цвет",88);
    var colors=["173451","173451","497087","23374A","D24C38","A9B6C2","A9B6C2","007F73","BB2541","925100","D24C38"];
    function styleRow(n,parent){
        var r=row(parent||styles);label(r,roles[n],112);
        var c=edit(r,"font"+n,n<2||n===4||n===7?bold:regular,172);c.helpTip="Название PostScript. Для поиска нажмите …";
        var b=r.add("button",undefined,"…");b.preferredSize=[27,24];b.helpTip="Найти шрифт по названию или начертанию";
        b.onClick=function(){c.text=chooseFont(c.text);updateSketch();};
        edit(r,"size"+n,0,52);swatch(r,"color"+n,colors[n],roles[n]);
    }
    for(i=0;i<8;i++)styleRow(i);
    label(styles,"Размер 0 — авто. Нажмите на цвет для выбора CMYK и образцов документа.");
    g=row(styles);var same=g.add("button",undefined,"Шрифт будней для всех");
    same.onClick=function(){for(var j=0;j<roles.length;j++)controls["font"+j].text=value("font3");updateSketch();};
    check(g,"fit","Уменьшать текст до размера ячейки",true);
    g=row(dates);label(g,"Язык",105);menu(g,"lang",["Русский","English"],0,123);
    menu(g,"abbr",["Пн, Вт, Ср…","ПН, ВТ, СР…","П, В, С…","пн. вт. ср.…","пн вт ср…"],0,158);
    g=row(dates);label(g,"Начало недели",105);menu(g,"sun",["Понедельник","Воскресенье"],0,145);
    check(g,"upper","МЕСЯЦЫ ПРОПИСНЫМИ",false);
    g=row(dates);check(g,"numbers","Номера недель ISO",true);check(g,"total","Число недель в заголовке года",false);
    label(dates,"Номер строки определяется по четвергу. В году ISO 52 или 53 недели.");
    g=row(dates);check(g,"adj","Даты соседних месяцев",true);check(g,"zero","Ведущий ноль (01–09)",false);
    g=row(dates);label(g,"Выходные",95);
    var ruDays="Пн Вт Ср Чт Пт Сб Вс".split(" ");
    for(i=0;i<7;i++)check(g,"wd"+i,ruDays[i],i>=5);
    check(dates,"accent","Цвет выходных в названиях дней недели",true);
    label(dates,"Особые даты выбранного года • выделяются своим стилем");
    edit(dates,"special","",475);
    label(dates,"Пример   01.01, 08.03, 09.05     •     Укажите праздники и важные события вручную.");
    var fine=tab("Размеры");
    g=row(fine);label(g,"Название месяца",150);
    menu(g,"align",["По центру","По левому краю","По правому краю"],0,180);
    g=row(fine);label(g,"После месяца, мм",150);edit(g,"gapMonth",0);
    label(g,"После дней недели, мм");edit(g,"gapWeek",0);
    g=row(fine);label(g,"Ширина ячейки, мм",150);edit(g,"cellW",0);
    label(g,"Высота, мм");edit(g,"cellH",0);
    label(fine,"0 — рассчитать по области. Сетка с заданной шириной центрируется.");
    g=row(fine);label(g,"Сдвоенные даты",150);edit(g,"pairSize",78);
    label(g,"% кегля");edit(g,"pairShift",20);label(g,"% сдвига");
    g=row(fine);label(g,"Трекинг месяца",150);edit(g,"trackMonth",0);
    label(g,"Трекинг дат");edit(g,"trackDay",0);
    g=row(fine);label(g,"Длина линии, %",150);edit(g,"ruleLength",100);
    label(g,"Смещение вниз, мм");edit(g,"ruleOffset",0);
    label(fine,"Длина и сдвиг действуют в режиме «Под днями недели».");
    g=row(fine);
    action(g,"Экспорт настроек…",function(){
        var f=File.saveDialog("Сохранить оформление .cgrid");
        if(!f)return;
        if(!/\.cgrid$/i.test(f.name)){f=new File(f.fsName+".cgrid");if(f.exists&&!confirm("Заменить файл?"))return;}
        writeText(f,serialize());
    });
    action(g,"Импорт настроек…",function(){
        var f=File.openDialog("Выберите шаблон .cgrid");
        if(f)applyTemplate(readText(f));
    });
    label(fine,"Шаблон сохраняет оформление и макет. Год и личные даты остаются текущими.");
    var jobs=tab("РФ и даты");
    g=row(jobs);label(g,"Рабочие дни",115);
    menu(g,"workMode",["По выбранным дням недели","РФ • пятидневка + поправки файла","Свои выходные + поправки файла"],0,330);
    label(jobs,"РФ • 2025–2027. Сб и вс — выходные с учётом переносов. Региональные даты задайте вручную.");
    g=row(jobs);label(g,"Элемент",112);label(g,"Шрифт и начертание",209);label(g,"Пт",52);label(g,"Цвет",88);
    styleRow(8,jobs);styleRow(9,jobs);styleRow(10,jobs);
    check(jobs,"saturday","Отдельное оформление выходных суббот",false);
    g=row(jobs);label(g,"Файл UTF-8");var csvPath=edit(g,"exceptions","",291);
    action(g,"Выбрать…",function(){
        var f=File.openDialog("Поправки к календарю • CSV или TXT");
        if(f){parseDays(readText(f));csvPath.text=f.fsName;if(value("workMode")===0)controls.workMode.selection=2;refresh();}
    });
    action(g,"Сброс",function(){csvPath.text="";refresh();},60);
    label(jobs,"Одна дата в строке, без заголовка. Пример   2027-02-20;С");
    label(jobs,"П — праздник, В — выходной, Р — рабочий, С — сокращённый рабочий.");
    // Machine-readable overrides are stored as dated rows, never in design presets.
    var overrides=controls.manual={type:"data",text:prefs.manual||""};
    function manualText(data){
        var rows=[],codes={3:"Р",4:"В",8:"П",9:"С"},y,key;
        for(y in data)if(data.hasOwnProperty(y)){
            for(key in data[y])if(data[y].hasOwnProperty(key)){
                var bits=key.split("-");
                rows.push(("0000"+y).slice(-4)+"-"+pad(+bits[0]+1)+"-"+pad(+bits[1])+";"+codes[data[y][key]]);
            }
        }
        rows.sort();return rows.join("\n");
    }
    function calendarData(y){
        var cfg={year:y,mark:special(value("special"),y),workMode:value("workMode"),saturday:value("saturday"),
            custom:{},federal:{},manual:parseDays(overrides.text)};
        for(var n=0;n<7;n++)cfg["wd"+n]=value("wd"+n);
        if(cfg.workMode===1){
            if(!rf[y])throw Error("Для "+y+" нет встроенных переносов. Выберите режим «Свои выходные + поправки файла» или «По выбранным дням недели».");
            cfg.federal[y]=workMap(y);
        }
        if(cfg.workMode&&clean(csvPath.text)){
            var input=new File(clean(csvPath.text));
            if(!input.exists)throw Error("Файл поправок недоступен. Выберите его заново или нажмите «Сброс».");
            cfg.custom=parseDays(readText(input));
        }
        return cfg;
    }
    function editCalendar(){
        var y=number(year.text,1,9999,"Год",true),cfg=calendarData(y),map=cfg.manual[y]||{};
        cfg.manual[y]=map;
        var dialog=new Window("dialog","Разметка дат • "+y);
        dialog.alignChildren="fill";dialog.spacing=8;
        var nav=row(dialog),previous=nav.add("button",undefined,"‹"),which=nav.add("dropdownlist",undefined,RU),next=nav.add("button",undefined,"›");
        previous.preferredSize=next.preferredSize=[40,25];which.preferredSize.width=190;
        which.selection=example.selection?example.selection.index:value("from");
        var summary=label(nav,"",155);
        var toolbar=row(dialog);label(toolbar,"Назначить");
        var tool=toolbar.add("dropdownlist",undefined,["Выходной","Праздник","Рабочий","Сокращённый","Авто • снять назначение"]);
        tool.preferredSize.width=206;tool.selection=0;
        var codes=[4,8,3,9,0],letters={3:"Р",4:"В",7:"Л",8:"П",9:"С",10:"В"};
        var meanings={3:"Рабочий",4:"Выходной",7:"Личная дата",8:"Праздник",9:"Сокращённый",10:"Выходная суббота"};
        var offset=value("sun"),head=row(dialog),cells=[];
        head.spacing=4;
        for(var j=0;j<7;j++){
            var title=label(head,ruDays[mod(j-offset)],66);title.justify="center";
        }
        function changeDay(button){
            if(!button.dateNumber)return;
            var key=which.selection.index+"-"+button.dateNumber,role=codes[tool.selection.index];
            if(!role||map[key]===role)delete map[key];else map[key]=role;
            fillDays();
        }
        function buildCell(r){
            var cell=r.add("button",undefined," ");cell.preferredSize=[66,34];
            cell.onClick=function(){changeDay(cell);};cells.push(cell);
        }
        for(var rr=0;rr<6;rr++){
            var lineRow=row(dialog);lineRow.spacing=4;
            for(j=0;j<7;j++)buildCell(lineRow);
        }
        function fillDays(){
            var m=which.selection.index,a=month(y,m,offset),total=0;
            previous.enabled=m>0;next.enabled=m<11;
            for(var k=0;k<42;k++){
                var cell=cells[k],n=k-a.off+1,key=m+"-"+n;
                cell.dateNumber=n>=1&&n<=a.n?n:0;
                cell.enabled=!!cell.dateNumber;
                if(!cell.dateNumber){cell.text="";cell.helpTip="";continue;}
                var role=dayStyle(cfg,y,m,n,mod(k-offset));
                if(map[key])total++;
                cell.text=pad(n)+" "+letters[role]+(map[key]?"*":"");
                cell.helpTip=pad(n)+"."+pad(m+1)+" • "+meanings[role]+(map[key]?" • вручную":" • авто");
            }
            summary.text="Вручную за месяц  "+total;
        }
        previous.onClick=function(){which.selection=which.selection.index-1;fillDays();};
        next.onClick=function(){which.selection=which.selection.index+1;fillDays();};
        which.onChange=fillDays;
        label(dialog,"Р — рабочий, В — выходной, П — праздник, С — сокращённый, Л — личный.");
        label(dialog,"* — вручную. Повторный щелчок тем же статусом возвращает авто.");
        var bottom=row(dialog);
        action(bottom,"Сбросить месяц",function(){
            var m=which.selection.index;
            for(var n=1;n<=31;n++)delete map[m+"-"+n];
            fillDays();
        });
        action(bottom,"Сбросить год",function(){
            if(confirm("Снять все ручные назначения за "+y+" год?")){
                cfg.manual[y]=map={};fillDays();
            }
        });
        bottom.add("button",undefined,"Применить",{name:"ok"});
        bottom.add("button",undefined,"Отмена",{name:"cancel"});
        fillDays();
        if(dialog.show()===1){
            overrides.text=manualText(cfg.manual);
            if(which.selection&&which.selection.index>=value("from")&&which.selection.index<=value("to"))example.selection=which.selection.index;
            refresh();
        }
    }
    function resync(){
        var y=number(year.text,1,9999,"Год",true),data=calendarData(y);
        var work=0,holiday=0,shortened=0,manual=0;
        for(var m=0;m<12;m++)for(var n=1;n<=days(y,m);n++){
            var key=m+"-"+n,wd=mod(start(y,m)+n-1);
            // Personal highlights change appearance only.
            data.mark={};
            var status=dayStyle(data,y,m,n,wd);
            if(status===3||status===9)work++;
            if(status===9)shortened++;
            if(status===8)holiday++;
            if(data.manual[y]&&data.manual[y][key])manual++;
        }
        refresh();
        var src=data.workMode===1?"Пятидневка РФ":"Настройки недели";
        if(data.workMode&&clean(csvPath.text))src+=data.custom[y]?" + файл":" • в файле нет дат этого года";
        alert(src+" • "+y+"\nРабочих дней — "+work+", из них сокращённых — "+shortened+
            "\nДней отдыха — "+((leap(y)?366:365)-work)+", из них праздников — "+holiday+"\nНазначено вручную — "+manual);
    }
    g=row(jobs);
    action(g,"Разметить даты…",editCalendar,160);
    action(g,"Обновить и сверить",resync,173);
    var manualStatus=label(g,"",170);
    label(jobs,"Приоритет у ручной разметки, затем у личных дат, файла и базового календаря.");

    var decor=tab("Фон и рамки");
    function bandOption(k,t,hexValue){
        var r=row(decor);var toggle=check(r,k,t,false);toggle.preferredSize.width=260;
        swatch(r,k+"Ink",hexValue,t);
    }
    bandOption("monthBg","Подложка месяца","E1ECF5");
    bandOption("daysBg","Подложка дней недели","EFF4F9");
    bandOption("stripes","Чередование строк","F3F6F9");
    bandOption("weekBg","Столбцы выходных","FFF1EC");
    bandOption("border","Рамка месяца","B4C4D5");
    g=row(decor);label(g,"Скругление, мм");edit(g,"radius",1);
    label(g,"Рамка, пт");edit(g,"borderWeight","0,5");
    g=row(decor);label(g,"Праздники и особые даты");
    menu(g,"badge",["Без маркера","Круг","Кольцо","Подложка","Рамка"],0,144);
    swatch(g,"badgeInk","FFDFAB","Маркер");
    label(decor,"Цвет цифр меняется на вкладках «Шрифты» и «РФ и даты».");
    label(decor,"Полосы выходных отмечают столбцы. Переносы учитываются в цвете чисел.");
    // ScriptUI sketch. Use the same calendar and layout as Illustrator.
    var basicTabs=tabs;
    tabs=stack.add("tabbedpanel");tabs.preferredSize=[590,421];
    var proTabs=tabs,typ=tab("Текст"),art=tab("Ячейки"),quart=tab("Квартал"),events=tab("События"),free=tab("Вставки"),print=tab("Печать");
    tabs=basicTabs;
    function fields(parent,items){
        var r=row(parent);
        for(var j=0;j<items.length;j+=3){label(r,items[j]);edit(r,items[j+1],items[j+2],56);}
        return r;
    }
    function fileRow(p,title,key,folder){
        var a=row(p);label(a,title,111);var t=edit(a,key,"",312);
        action(a,"Обзор…",function(){var f=folder?Folder.selectDialog(title):File.openDialog(title);if(f){t.text=f.fsName;refresh();}});
    }
    g=row(typ);label(g,"Элемент",118);label(g,"По X, %",70);label(g,"По Y, %",70);label(g,"Сдвиг, пт",70);label(g,"Трекинг",70);
    typ.spacing=4;
    for(i=0;i<roles.length;i++){
        g=row(typ);label(g,roles[i],118);edit(g,"sx"+i,100,70);edit(g,"sy"+i,100,70);edit(g,"base"+i,0,70);edit(g,"kern"+i,"",70);
    }
    g=row(typ);var srcStyle=g.add("dropdownlist",undefined,roles),destStyle=g.add("dropdownlist",undefined,roles);
    srcStyle.selection=3;destStyle.selection=4;
    action(g,"Копировать стиль",function(){
        var keys=["font","size","color","sx","sy","base","kern"];
        for(var j=0;j<keys.length;j++){
            var obj=controls[keys[j]+destStyle.selection.index];obj.text=value(keys[j]+srcStyle.selection.index);
            if(obj.repaint)obj.repaint();
        }refresh();
    });
    label(typ,"Пустой трекинг берётся из «Размеров». Сдвиг может выходить за ячейку.");
    g=row(art);label(g,"Числа");menu(g,"pos",["Слева вверху","Сверху","Справа вверху","Слева","По центру","Справа","Слева внизу","Снизу","Справа внизу"],4,167);
    label(g,"Форма");menu(g,"tile",["Нет","Круг","Прямоугольник","Скруглённая"],0,151);
    g=row(art);label(g,"Будни");swatch(g,"paper","E9EFF4","Будни");label(g,"Выходные");swatch(g,"redPaper","FFE3D8","Выходные");check(g,"inverse","Инверсия",false);
    g=row(art);check(g,"dashes","Пунктир",false);check(g,"divider","Линия после №",false);check(g,"today","Сегодня",false);swatch(g,"todayInk","F4B942","Сегодня");
    g=row(art);label(g,"Непрозрачность соседних дат, %");edit(g,"opacity",100);
    check(g,"monthNo","Номера месяцев",false);
    g=row(art);label(g,"Подзаголовок");edit(g,"subtitle","",370);
    g=row(art);check(g,"dual","Русский + English",false);check(g,"quarterTag","Кварталы",false);check(g,"mini","Два мини-месяца",false);
    g=row(art);check(g,"perpetual","Вечная сетка",false);label(g,"Первый день");menu(g,"first",ruDays,0,70);label(g,"Дней");menu(g,"length",["28","29","30","31"],3,65);
    label(art,"Вечная сетка — один месяц без года. В планинге числа вверху слева.");
    g=row(art);check(g,"useStyles","Применять стили символов документа с именами элементов",false);
    label(art,"Стили с именами «Месяц», «Будни» и т. д. применяются перед настройками текста.");
    g=row(quart);label(g,"Комплект");menu(g,"extent",["По диапазону","12 • январь – декабрь","13 • с декабря","14 • с декабря по январь"],0,243);
    fields(quart,["Центр, %","boost",120,"Пружина, мм","spring",0,"Реклама, мм","ad",0]);
    g=row(quart);check(g,"trimCenter","Метки центра",false);check(g,"eye","Пикколо",false);label(g,"Ø, мм");edit(g,"diam",5);
    g=row(quart);check(g,"qPaint","Свои цвета и размеры трёх блоков",false);
    g=row(quart);label(g,"Месяц",120);label(g,"Полоса",87);label(g,"Текст",87);label(g,"Ширина, мм",91);label(g,"Высота, мм",90);
    for(i=0;i<3;i++){
        g=row(quart);label(g,["Верхний","Центральный","Нижний"][i],120);
        swatch(g,"qBg"+i,["E2EAF1","174566","E2EAF1"][i],"Полоса");swatch(g,"qInk"+i,i===1?"FFFFFF":"19314C","Заголовок");
        edit(g,"qW"+i,0,91);edit(g,"qH"+i,0,90);
    }
    label(quart,"0 — автоматически. Интервал между блоками задаётся на вкладке «Макет».");
    label(quart,"Метки печатаются. Реклама и пружина резервируют место сверху листа.");
    g=row(quart);label(g,"Текст рекламы");edit(g,"adText","",338);
    g=row(events);check(g,"ordinal","День года",false);check(g,"remain","Осталось дней",false);check(g,"moon","Фазы Луны ≈",false);
    g=row(events);check(g,"official","Названия праздников РФ",false);check(g,"stats","Рабочие дни и часы",false);
    fields(events,["Рабочая неделя, ч","hours",40]);
    fileRow(events,"CSV или ICS","eventPath",false);
    label(events,"CSV в UTF-8 • ГГГГ-ММ-ДД;Название или ММ-ДД;Название для ежегодных дат.");
    label(events,"ICS • начало события по дате файла. Поддерживается ежегодный повтор.");
    label(events,"Для именин, дней рождения, профессиональных и корпоративных дат");
    label(events,"загрузите свой список. В одну дату можно записать несколько событий.");
    check(events,"sampleEvents","Примеры • День знаний, учителя, работников леса, именины Татьяны",false);
    label(events,"Фазы Луны расчётные. Рабочие часы рассчитаны для пятидневки.");
    g=row(free);label(g,"Свободные клетки");menu(g,"insert",["Даты / пусто","Мини-месяц до","Мини-месяц после","Логотип или QR из файла","Реклама","Заметки","Праздники месяца"],0,238);
    fileRow(free,"Изображение","logo",false);
    g=row(free);label(g,"Текст");edit(g,"promo","",398);
    label(free,"Используется самый длинный свободный участок первой или последней");
    label(free,"строки. Для мини-месяца нужны три клетки, для остальных вставок — две.");
    label(free,"Для QR загрузите готовый файл с полями. Проверьте читаемость до печати.");
    g=row(print);check(g,"outline","Текст в кривые",false);check(g,"black","Чёрный 100 K",false);check(g,"inspect","Проверить макет",true);
    fields(print,["Минимум, пт","minPt",5,"Вылеты PDF, мм","bleed",3]);
    g=row(print);label(g,"Экспорт");menu(g,"output",["Не экспортировать","AI","PDF","AI и PDF"],0,193);check(g,"splitFiles","По файлу на месяц",false);
    fileRow(print,"Папка","outDir",true);
    check(print,"crop","Обрезные метки в PDF",false);
    label(print,"Экспортируется только календарь. Для нескольких монтажных областей");
    label(print,"создаётся отдельный файл на каждый лист. Существующие файлы сохраняются.");
    label(print,"Вылеты задают границы PDF. Фон автоматически не растягивается.");
    label(print,"Обновление заменяет содержимое группы. Копия старой группы скрывается.");
    var deck=top.add("dropdownlist",undefined,["Основные настройки","Дополнительно"]);deck.selection=lastDeck;
    function flip(){basicTabs.visible=deck.selection.index===0;proTabs.visible=!basicTabs.visible;}
    deck.onChange=flip;flip();
    var palettes=[
        ["Классика","000000","D3272F","E9E9E9"],["Корпоративная","173A60","138DBD","E0F1FB"],
        ["Природа","163C32","588629","E6F3DF"],["Премиальная","241F19","A27824","F6EBD4"],
        ["Минимализм","343940","727B85","EEF0F1"],["Индустриальная","26303D","F06420","EBEEF2"],
        ["Пастель","655272","B95376","F6EDF7"],["Монохром K","000000","777777","EEEEEE"]];
    function recolor(n){
        var a=palettes[n],keys=["color0","color1","color2","color3","color4","color5","color6","color7","color8","color9","color10","monthBgInk","daysBgInk","paper","redPaper","line","weekBgInk","borderInk","badgeInk","stripesInk","todayInk","qBg0","qBg1","qBg2","qInk0","qInk1","qInk2"];
        var mapped=[1,1,1,1,2,4,4,2,2,2,2,3,3,3,3,4,3,4,3,3,3,3,1,3,1,5,1];
        a[4]="ADADAD";a[5]="FFFFFF";
        for(var j=0;j<keys.length;j++){
            var c=controls[keys[j]],v=mapped[j];
            c.text=n===7?"0;0;0;"+[0,100,60,8,30,0][v]:"#"+a[v];c.repaint();
        }
        refresh();
    }
    var schemes=[];for(i=0;i<palettes.length;i++)schemes.push(palettes[i][0]);
    var scheme=typeRow.add("dropdownlist",undefined,schemes);scheme.selection=0;
    action(typeRow,"Применить цвета",function(){recolor(scheme.selection.index);});
    function gallery(){
        var dialog=new Window("dialog","Каталог макетов"),rg;
        function card(r,n){
            var cell=r.add("group");cell.orientation="column";
            var panel=cell.add("panel");panel.preferredSize=[207,125];
            panel.onDraw=function(){
                var g=this.graphics;
                function rect(x,y,w,h,c){g.newPath();g.rectPath(x,y,w,h);g.fillPath(g.newBrush(g.BrushType.SOLID_COLOR,c));}
                var c=[3,4,4,1,1,1,1,1,3,1,1,1][n]||1,rn=[4,3,3,3,1,1,1,12,1,12,1,1][n]||1;
                rect(0,0,207,125,[0.95,0.97,1,1]);
                for(var y=0;y<rn;y++)for(var x=0;x<c;x++){
                    var w=188/c-4,h=109/rn-3,l=11+x*188/c,t=8+y*109/rn;
                    rect(l,t,w,Math.max(1,h*0.19),[0.1,0.24,0.4,1]);
                    var nx=n===7||n===9?31:7,ny=rn>=10?1:5;
                    for(var a=0;a<nx;a++)for(var b=0;b<ny;b++)rect(l+(a+0.14)*w/nx,t+h*0.27+b*h*0.73/ny,w*0.66/nx,h*0.48/ny,a%7>4?[0.92,0.39,0.28,1]:[0.55,0.69,0.8,1]);
                }
            };
            action(cell,ready[n][0],function(){presetList.selection=n;applyTemplate(readyTemplate(n));dialog.close();},224);
        }
        for(var n=0;n<ready.length;n++){if(n%3===0)rg=row(dialog);card(rg,n);}
        dialog.show();
    }
    action(presetBar,"Каталог…",gallery);
    var history=[],lastState=null;
    function snapshotUI(){
        var o={};for(var k in controls)if(controls.hasOwnProperty(k))o[k]=value(k);
        return o;
    }
    function restoreUI(o){
        loading=true;
        try{for(var k in o)if(controls.hasOwnProperty(k)){
            var c=controls[k];
            if(menus[k])c.selection=o[k];else if(checks[k])c.value=o[k];
            else {c.text=String(o[k]);if(c.repaint)c.repaint();}
        }}finally{loading=false;}refresh();
    }
    function remember(){
        if(!liveReady)return;
        var now=snapshotUI();
        if(lastState)for(var k in now)if(now[k]!==lastState[k]){
            history.push(lastState);if(history.length>30)history.shift();break;
        }
        lastState=now;
    }
    function resetPage(){
        var selected=deck.selection.index?proTabs.selection:tabs.selection,o={};
        for(var k in controls)if(controls.hasOwnProperty(k)){
            var p=controls[k].hostPanel||controls[k].parent;
            while(p&&p!==selected)p=p.parent;
            if(p&&defaults.hasOwnProperty(k))o[k]=defaults[k];
        }
        restoreUI(o);
    }
    action(presetBar,"Назад",function(){if(history.length){var o=history.pop();lastState=null;restoreUI(o);}},69).helpTip="Отменить последнее изменение";
    action(presetBar,"Сброс вкладки",resetPage,115);
    var side=mainRow.add("group");side.orientation="column";side.alignChildren="fill";
    var pickerRow=row(side);
    label(pickerRow,"Эскиз месяца",112);
    var example=pickerRow.add("dropdownlist",undefined,RU);example.preferredSize.width=165;
    example.selection=lastExample>=0?lastExample:value("from");
    var navBar=row(side);
    action(navBar,"‹",function(){example.selection=Math.max(value("from"),example.selection.index-1);updateSketch();},32);
    action(navBar,"›",function(){example.selection=Math.min(value("to"),example.selection.index+1);updateSketch();},32);
    var whole=navBar.add("checkbox",undefined,"Весь год"),zoom=navBar.add("dropdownlist",undefined,["100%","125%","150%","200%"]);zoom.selection=0;
    whole.onClick=zoom.onChange=updateSketch;
    var canvas=side.add("panel");canvas.preferredSize=[305,250];
    var dimensions=label(side,"",303);
    var note=side.add("statictext",undefined,"",{multiline:true});note.preferredSize=[303,48];
    var scene=null,updating=false,liveReady=false;
    function sketchGroup(){return {groupItems:{add:sketchGroup}};}
    function sketchText(screen,str,st,key){
        var attr={size:10},frame={textRange:{characterAttributes:attr},contents:String(str),
            geometricBounds:[0,0,0,0],x:0,y:0,font:st.font,ink:key};
        frame.translate=function(dx,dy){
            this.x+=dx;this.y+=dy;
            var b=this.geometricBounds;
            this.geometricBounds=[b[0]+dx,b[1]+dy,b[2]+dx,b[3]+dy];
        };
        frame.measure=function(pt){
            attr.size=pt;
            var width=pt*this.contents.length*Math.max(0.1,0.57+(attr.tracking||0)/1000);
            this.geometricBounds=[this.x-width/2,this.y+pt*0.55,this.x+width/2,this.y-pt*0.55];
        };
        screen.texts.push(frame);return frame;
    }
    function miniScene(s,selected){
        var page=pageConfig(s,s.splitPages?selected:s.from);
        if(whole.value&&s.splitPages){
            var src={},key;for(key in s)if(s.hasOwnProperty(key))src[key]=s[key];
            src.kind=0;src.splitPages=false;src.cols=Math.min(3,src.to-src.from+1);src.rows=Math.ceil((src.to-src.from+1)/src.cols);
            src.gx=src.gy=src.cellH=src.cellW=0;src.bw=src.pitch=(s.w-2*s.margin)/src.cols;src.bh=(s.h-2*s.margin-s.header)/src.rows;
            page=pageConfig(src,s.from);
        }
        var screen={texts:[],lines:[],shapes:[],colors:{},index:s.kind===1?1:(s.splitPages?0:selected-s.from)};
        screen.all=whole.value;screen.zoom=zoom.selection?[1,1.25,1.5,2][zoom.selection.index]:1;if(screen.all){screen.left=0;screen.top=s.h;screen.w=s.w;screen.h=s.h;}
        page.screen=screen;page.bounds=[0,s.h,s.w,0];
        draw(null,sketchGroup(),page);
        function cache(key){
            if(!screen.colors[key])screen.colors[key]=previewRGB(channels(key));
        }
        var k;
        for(k=0;k<screen.texts.length;k++)cache(screen.texts[k].ink);
        for(k=0;k<screen.lines.length;k++)cache(screen.lines[k].ink);
        for(k=0;k<screen.shapes.length;k++)cache(screen.shapes[k].ink);
        return screen;
    }
    function drawScene(panel,pic){
        var g=panel.graphics,width=panel.size.width,height=panel.size.height;
        function brush(c){return g.newBrush(g.BrushType.SOLID_COLOR,c);}
        function pen(c,w){return g.newPen(g.PenType.SOLID_COLOR,c,Math.max(0.6,w));}
        g.newPath();g.rectPath(0,0,width,height);g.fillPath(brush([1,1,1,1]));
        if(!pic||!pic.w)return;
        var z=Math.min((width-18)/pic.w,(height-18)/pic.h);
        z*=pic.zoom||1;if(z<=0)return;
        function X(a){return (width-pic.w*z)/2+(a-pic.left)*z;}
        function Y(a){return (height-pic.h*z)/2+(pic.top-a)*z;}
        var k,obj,color,sz,font,measure,face,style;
        for(k=0;k<pic.shapes.length;k++){
            obj=pic.shapes[k];color=pic.colors[obj.ink];
            g.newPath();
            if(obj.oval)g.ellipsePath(X(obj.x),Y(obj.y),obj.w*z,obj.h*z);
            else g.rectPath(X(obj.x),Y(obj.y),obj.w*z,obj.h*z);
            if(obj.stroke)g.strokePath(pen(color,obj.stroke*z));else g.fillPath(brush(color));
        }
        for(k=0;k<pic.lines.length;k++){
            obj=pic.lines[k];g.newPath();g.moveTo(X(obj.x1),Y(obj.y1));g.lineTo(X(obj.x2),Y(obj.y2));
            g.strokePath(pen(pic.colors[obj.ink],obj.stroke*z));
        }
        var cache={};
        for(k=0;k<pic.texts.length;k++){
            obj=pic.texts[k];sz=Math.max(2,Math.round(obj.textRange.characterAttributes.size*z));
            face=obj.font.family||obj.font.name;
            style=/bold|black|heavy/i.test(obj.font.name)?"BOLD":"REGULAR";
            var fontKey=face+"_"+style+"_"+sz;
            if(!cache[fontKey]){
                try{cache[fontKey]=ScriptUI.newFont(face,style,sz);}
                catch(e){try{cache[fontKey]=ScriptUI.newFont("dialog","REGULAR",sz);}catch(ignore){cache[fontKey]=g.font;}}
            }
            font=cache[fontKey];measure=g.measureString(obj.contents,font);
            g.drawString(obj.contents,pen(pic.colors[obj.ink],1),X(obj.x)-measure.width/2,Y(obj.y)-measure.height/2,font);
        }
    }
    canvas.onDraw=function(){
        try{drawScene(this,scene);}
        catch(err){note.text="Эскиз недоступен. Используйте полный предпросмотр.";}
    };
    function updateSketch(){
        if(!liveReady||loading||updating)return;
        updating=true;
        try{
            var s=settings(!!selectedData&&value("target")===0&&value("from")===value("to")),chosen=example.selection?example.selection.index:s.from;
            if(chosen<s.from||chosen>s.to){chosen=s.from;example.selection=chosen;}
            scene=miniScene(s,chosen);
            dimensions.text="Месяц   "+pct(s.bw/MM)+" × "+pct(s.bh/MM)+" мм";
            note.text=s.warning||"Шрифты и контуры показаны приблизительно. Точный макет откроется по кнопке «Предпросмотр».";
        }catch(e){scene=null;dimensions.text="Проверьте настройки";note.text=e.message;}
        finally{updating=false;}
        try{canvas.notify("onDraw");}catch(ignore){canvas.visible=false;canvas.visible=true;}
    }
    function enableLive(){
        for(var k in controls)if(controls.hasOwnProperty(k)){
            var c=controls[k];
            if(checks[k])c.onClick=refresh;
            else if(menus[k])c.onChange=refresh;
            else if(c.type!=="color"&&c.type!=="data"){c.onChange=refresh;c.onChanging=refresh;}
        }
        example.onChange=updateSketch;liveReady=true;
    }
    var tabList=[layout,styles,dates,fine,jobs,decor];
    var proList=[typ,art,quart,events,free,print];proTabs.selection=proList[lastPro];
    tabs.selection=tabList[lastTab]||layout;
    var foot=row(win);foot.alignment="right";action(foot,"Разметить даты…",editCalendar,160);var preview=foot.add("button",undefined,"Предпросмотр"),create=foot.add("button",undefined,"Создать",{name:"ok"});
    foot.add("button",undefined,"Отмена",{name:"cancel"});
    function refresh(){
        if(loading||updating)return;
        remember();
        var y=Number(year.text),n=value("to")-value("from")+1,c=Math.min(n,value("cols")+1);
        var kind=value("kind"),quarter=kind===1,split=quarter||value("separate");
        if(quarter&&value("extent"))n=11+value("extent");
        if(kind===3||kind===5)c=1;
        if(kind===4)c=n;
        if(kind===6)c=Math.min(3,n);
        if(kind===5)split=false;
        if(value("perpetual")){n=c=1;split=false;}
        cols.enabled=!split&&(kind<3||kind===7);controls.separate.enabled=!quarter;
        controls.compact.enabled=kind!==2&&(kind<3||kind>5)&&!value("perpetual");
        controls.grid.enabled=value("kind")!==2;
        info.text=y>=1&&y<=9999&&y===Math.floor(y)&&n>0?
            (leap(y)?366:365)+" дней в году    •    "+weeks(y)+" нед. ISO    •    "+n+" мес.    •    "+(split?n+" лист.  "+(quarter?"(−1 / 0 / +1)":""):c+" × "+Math.ceil(n/c)+" блоков"):"Проверьте год и диапазон месяцев";
        format.enabled=value("target")===1||value("target")===2;dims.enabled=format.enabled&&value("format")===4;
        var countManual=0,marked=parseDays(overrides.text)[y];
        if(marked)for(var mk in marked)if(marked.hasOwnProperty(mk))countManual++;
        manualStatus.text="Вручную за год  "+countManual;
        controls.total.enabled=value("title");updateSketch();
    }
    kindList.onChange=controls.separate.onClick=year.onChanging=from.onChange=to.onChange=cols.onChange=target.onChange=format.onChange=controls.title.onClick=refresh;refresh();
    function settings(update){
        var s={},k,j;
        for(k in controls)if(controls.hasOwnProperty(k))s[k]=value(k);
        if(update){s.target=0;s.update=true;}
        s.newDoc=s.target===1||s.target===2;
        if(!doc&&!s.newDoc)throw Error("Выберите новый документ CMYK или RGB.");
        s.year=number(s.year,1,9999,"Год",true);
        s.from=value("from");s.to=value("to");s.cols=value("cols");
        s.count=s.to-s.from+1;
        if(s.count<1)throw Error("Конечный месяц должен быть не раньше начального.");
        var cal=s.perpetual?{mark:{},manual:{},custom:{},federal:{}}:calendarData(s.year);
        s.mark=cal.mark;s.manual=cal.manual;s.custom=cal.custom;s.federal=cal.federal;
        s.detail=!!(s.ordinal||s.remain||s.official||s.moon||s.sampleEvents||clean(s.eventPath));
        if(s.detail)s.compact=false;
        s.events={};
        if(!s.perpetual&&clean(s.eventPath))s.events=eventMap(readText(new File(s.eventPath)));
        if(s.sampleEvents){
            var extras={"09-01":"День знаний","10-05":"День учителя","01-25":"Именины Татьяны"};
            for(k in extras)if(extras.hasOwnProperty(k))s.events[k]=(s.events[k]?s.events[k]+" · ":"")+extras[k];
        }
        s.hours=number(s.hours,5,100,"Часы");s.opacity=number(s.opacity,0,100,"Непрозрачность");
        s.minPt=number(s.minPt,0,200,"Минимальный кегль");
        s.bleed=number(s.bleed,0,25,"Вылеты")*MM;
        s.boost=number(s.boost,50,300,"Центральный блок")/100;
        s.reserved=0;
        if(s.perpetual){
            s.to=s.from;s.count=1;s.kind=0;s.title=s.numbers=s.yearMonth=s.quarterTag=s.adj=s.mini=s.monthNo=s.stats=s.detail=s.today=s.compact=false;
            s.insert=0;s.workMode=0;s.mark={};s.manual={};
        }
        if(s.kind===1){
            if(s.extent){s.from=0;s.to=11;s.count=11+s.extent;}
            s.reserved=(number(s.ad,0,5000,"Реклама")+number(s.spring,0,5000,"Пружина"))*MM;
            s.diam=number(s.diam,0.1,100,"Пикколо")*MM;
            s.ad=Number(String(s.ad).replace(",","."))*MM;
        }
        if(s.kind===3||s.kind===5){s.cols=0;s.cellW=0;s.cellH=0;}
        if(s.kind===5){s.separate=false;s.title=true;s.grid=3;}
        if(s.kind===4&&!s.separate)s.cols=s.count-1;
        if(s.kind===4){s.cellW=0;s.cellH=0;}
        if(s.kind===6){s.cols=2;s.quarterTag=true;}
        if(s.kind===7)s.mini=true;
        if(s.kind>=3&&s.kind<=5)s.numbers=false;
        s.splitPages=s.separate||s.kind===1;
        if(s.kind===2){s.compact=false;s.grid=3;}
        if(s.kind===1){
            s.yearMonth=true;
            if((s.year===1&&s.from===0)||(s.year===9999&&s.to===11))throw Error("Соседний месяц выходит за пределы 1–9999 годов.");
            if(s.workMode===1&&((s.from===0&&!rf[s.year-1])||(s.to===11&&!rf[s.year+1])))
                s.warning="За пределами 2025–2027 для соседнего месяца учтены только сб, вс и поправки файла. Праздники и переносы добавьте через файл.";
        }
        if(s.splitPages&&s.count>1&&!s.newDoc)throw Error("Для нескольких листов выберите новый документ RGB или CMYK. Для одного листа задайте одинаковые месяцы «С» и «по».");
        s.cols=s.splitPages?1:Math.min(s.cols+1,s.count);
        s.rows=s.kind===1?3:(s.splitPages?1:Math.ceil(s.count/s.cols));
        if(s.newDoc){
            var sz=[[210,297],[297,210],[297,420],[420,297]][s.format];
            s.w=(sz?sz[0]:number(s.width,10,5000,"Ширина"))*MM;
            s.h=(sz?sz[1]:number(s.height,10,5000,"Высота"))*MM;
        }else{
            var ab=update?savedArea():boundsFor(s.target);s.bounds=ab;
            s.w=Math.abs(Number(ab[2])-Number(ab[0]));s.h=Math.abs(Number(ab[1])-Number(ab[3]));
        }
        if(!(s.w>0&&s.h>0&&isFinite(s.w)&&isFinite(s.h)))
            throw Error("Недоступен размер монтажной области. Выберите новый документ.");
        s.margin=number(s.margin,0,2500,"Поля")*MM;
        s.gx=number(s.gx,0,2500,"Интервал по горизонтали")*MM;
        s.gy=number(s.gy,0,2500,"Интервал по вертикали")*MM;
        s.bw=(s.w-2*s.margin-(s.cols-1)*s.gx)/s.cols;
        s.header=s.title?Math.min((s.h-2*s.margin)*0.115,0.28*s.bw):0;
        s.bh=(s.h-2*s.margin-s.header-s.reserved-(s.rows-1)*s.gy)/s.rows;
        if(!isFinite(s.bw)||!isFinite(s.bh)||!isFinite(s.header))
            throw Error("Проверьте макет. Ширина "+s.w+", высота "+s.h+", столбцы "+s.cols+", строки "+s.rows+", поля "+s.margin+", интервалы "+s.gx+" / "+s.gy);
        if(s.bw<(s.kind===4?12:36)||s.bh<(s.kind===3||s.kind===5?9:36)||(s.title&&s.header<4))throw Error("Мало места. Уменьшите поля и интервалы или измените число столбцов.");
        channels(s.line);s.weight=number(s.weight,0.01,100,"Толщина линии");
        function mm(k,label){s[k]=number(s[k],0,5000,label)*MM;}
        mm("gapMonth","После месяца");mm("gapWeek","После дней недели");
        mm("cellW","Ширина ячейки");mm("cellH","Высота ячейки");
        s.pairSize=number(s.pairSize,10,150,"Размер пар")/100;
        s.pairShift=number(s.pairShift,0,60,"Сдвиг пар")/100;
        s.trackMonth=number(s.trackMonth,-1000,5000,"Трекинг месяца",true);
        s.trackDay=number(s.trackDay,-1000,5000,"Трекинг дат",true);
        s.ruleLength=number(s.ruleLength,1,100,"Длина линии")/100;
        s.ruleOffset=number(s.ruleOffset,-500,500,"Сдвиг линии")*MM;
        s.pitch=s.bw;
        if(s.cellW>0){
            s.bw=s.cellW*(s.numbers?8:7);
            if(s.bw>s.pitch+0.001)throw Error("Уменьшите ширину ячейки или число столбцов.");
        }
        mm("radius","Скругление");
        s.borderWeight=number(s.borderWeight,0.01,100,"Рамка");
        s.style=[];
        for(j=0;j<roles.length;j++){
            var font=byName["_"+s["font"+j]];
            if(!font)throw Error("Выберите доступный шрифт для элемента «"+roles[j]+"».");
            var pt=number(s["size"+j],0,1296,roles[j]);
            if(pt>0&&pt<0.1)throw Error("Минимальный кегль 0,1 пт. Для авторазмера введите 0.");
            s.style.push({font:font,size:pt,color:s["color"+j]});
            var aa=s.style[j];
            aa.sx=number(s["sx"+j],10,500,"Масштаб X");aa.sy=number(s["sy"+j],10,500,"Масштаб Y");
            aa.base=number(s["base"+j],-500,500,"Сдвиг");
            aa.tracking=clean(s["kern"+j])?number(s["kern"+j],-1000,5000,"Трекинг",true):(j===1?s.trackMonth:(j>=3?s.trackDay:0));
        }
        return s;
    }
    function positionMonth(y,m){
        return {year:y+Math.floor(m/12),month:((m%12)+12)%12};
    }
    function pageConfig(s,anchor){
        var page={},key,first=s.splitPages?anchor:s.from,last=s.splitPages?anchor:s.to;
        for(key in s)if(s.hasOwnProperty(key))page[key]=s[key];
        page.months=[];
        if(s.kind===1){first=anchor-1;last=anchor+1;}
        for(var slot=first;slot<=last;slot++){
            var item=positionMonth(s.year,slot);
            if(item.year<1||item.year>9999)throw Error("Соседний месяц выходит за пределы 1–9999 годов.");
            if(s.workMode===1&&!s.federal[item.year]){
                if(rf[item.year])s.federal[item.year]=workMap(item.year);
            }
            page.months.push(item);
        }
        page.anchor=anchor;
        return page;
    }
    function makeCalendar(d,layer,s){
        var count=s.splitPages?s.count:1;s.pages=[];
        for(var p=0;p<count;p++){
            var anchor=s.from+p-(s.kind===1&&s.extent>=2?1:0),page=pageConfig(s,anchor);
            if(s.splitPages){
                if(count>1)d.artboards.setActiveArtboardIndex(p);
                var at=positionMonth(s.year,anchor);if(s.newDoc)d.artboards[p].name=pad(at.month+1)+" "+RU[at.month]+" "+at.year;
            }
            s.pages.push(draw(d,layer,page));
        }
        if(count>1)d.artboards.setActiveArtboardIndex(0);
    }
    function draw(d,layer,s){
        var ab=s.bounds||d.artboards[d.artboards.getActiveArtboardIndex()].artboardRect;
        var left=Number(ab[0])+s.margin,topY=Number(ab[1])-s.margin,y=s.year;
        var names=s.lang?EN:RU, labels=s.lang?"Mo Tu We Th Fr Sa Su".split(" "):ruDays;
        var root=layer.groupItems.add();root.name=s.splitPages?RU[positionMonth(y,s.anchor).month]+" "+positionMonth(y,s.anchor).year:String(y);
        var ink={},screen=s.screen,blocks=[];
        function inkColor(h){
            if(s.black&&/^(#000000|0;0;0;100)$/i.test(h))h="0;0;0;100";
            if(!ink[h]){
                var c,a;
                if(String(h).charAt(0)==="#"&&d.documentColorSpace!==DocumentColorSpace.CMYK){
                    c=new RGBColor();
                    c.red=parseInt(h.substr(1,2),16);c.green=parseInt(h.substr(3,2),16);c.blue=parseInt(h.substr(5,2),16);
                }else{
                    a=channels(h);c=new CMYKColor();
                    c.cyan=a[0];c.magenta=a[1];c.yellow=a[2];c.black=a[3];
                }
                ink[h]=c;
            }
            return ink[h];
        }
        function line(parent,x1,y1,x2,y2){
            if(screen){screen.lines.push({x1:x1,y1:y1,x2:x2,y2:y2,stroke:s.weight,ink:s.line});return;}
            var p=parent.pathItems.add();p.setEntirePath([[x1,y1],[x2,y2]]);
            p.closed=false;p.filled=false;p.stroked=true;p.strokeWidth=s.weight;p.strokeColor=inkColor(s.line);if(s.dashes)p.strokeDashes=[3,2];
        }
        function shape(parent,x,y,w,h,color,stroke,radius,oval){
            if(screen){screen.shapes.push({x:x,y:y,w:w,h:h,ink:color,stroke:stroke,oval:oval});return;}
            var paths=parent.pathItems,p,r=Math.min(radius,w*0.49,h*0.49);
            if(oval)p=paths.ellipse(y,x,w,h);
            else if(r>0)p=paths.roundedRectangle(y,x,w,h,r,r);
            else p=paths.rectangle(y,x,w,h);
            p.filled=!stroke;p.stroked=!!stroke;
            if(stroke){p.strokeColor=inkColor(color);p.strokeWidth=stroke;}
            else p.fillColor=inkColor(color);
        }
        function markDay(parent,role,cx,cy,w,h){
            if(!s.badge||(role!==7&&role!==8))return;
            var round=s.badge<=2,ww=round?Math.min(w,h)*0.90:w*0.94,hh=round?ww:h*0.9;
            shape(parent,cx-ww/2,cy+hh/2,ww,hh,s.badgeInk,(s.badge===2||s.badge===4)?s.borderWeight:0,s.radius,round);
        }
        function setPoints(frame,points,role){
            var v=Number(points);
            if(!isFinite(v)||v<=0)throw Error("Проверьте размер текста • "+roles[role]+" ("+points+")");
            v=Math.round(Math.max(0.1,Math.min(1296,v))*100)/100;
            try{
                if(screen){frame.measure(v);return;}
                frame.textRange.characterAttributes.size=v;
            }catch(first){
                // A few hosts reject fractional point sizes on direct assignment.
                try{
                    var old=Number(frame.textRange.characterAttributes.size);
                    if(!(old>0)||!isFinite(old))throw first;
                    var percent=100*v/old;
                    frame.resize(percent,percent);
                }catch(second){throw Error(roles[role]+" • размер "+v+" пт. "+first);}
            }
        }
        function put(parent,str,role,x,cy,w,h,autoSize,tint,paired){
            var st=s.style[role],tone=s.style[tint===undefined?role:tint].color;
            var t=screen?sketchText(screen,str,st,tone):parent.textFrames.add();
            t.contents=String(str);
            var attr=t.textRange.characterAttributes;
            if(!screen&&s.useStyles)try{d.characterStyles.getByName(roles[role]).applyTo(t.textRange,true);}catch(ignore){}
            try{attr.textFont=st.font;}
            catch(fontError){throw Error(roles[role]+" • шрифт "+st.font.name+". "+fontError);}
            var points=Number(st.size);
            if(!(points>0&&isFinite(points)))points=Number(autoSize);
            if(!(points>0&&isFinite(points)))points=Math.min(Number(h)*0.55,Number(w)*0.45);
            if(paired)points=Math.min(points,autoSize);
            attr.tracking=st.tracking;attr.horizontalScale=st.sx;attr.verticalScale=st.sy;
            setPoints(t,points,role);
            attr=t.textRange.characterAttributes;
            if(!screen){attr.fillColor=inkColor(tone);attr.strokeColor=new NoColor();}
            var b=t.geometricBounds,tw=b[2]-b[0],th=b[1]-b[3];
            var ratio=Math.min(1,w*0.92/Math.max(0.01,tw),h*0.94/Math.max(0.01,th));
            if(ratio<1&&(paired||s.fit||!st.size)){
                setPoints(t,Math.min(points,1296)*ratio,role);
                b=t.geometricBounds;
            }
            var dx=x-(b[0]+b[2])/2;
            if(role===1&&s.align===1)dx=x-w/2+w*0.02-b[0];
            if(role===1&&s.align===2)dx=x+w/2-w*0.02-b[2];
            var dy=cy-(b[1]+b[3])/2+st.base;
            if(role>=3&&role!==5&&!paired&&s.pos!==4){
                var px=s.pos%3,py=Math.floor(s.pos/3);
                dx+=(px-1)*Math.max(0,(w*0.87-b[2]+b[0])/2);
                dy+=(1-py)*Math.max(0,(h*0.87-b[1]+b[3])/2);
            }
            if(role===6)t.opacity=s.opacity;
            t.translate(dx,dy);
            return t;
        }
        // Measure the three editable parts so narrow fonts stay together.
        function pair(parent,first,last,r1,r2,x,cy,w,h,baseSize){
            var cell=parent.groupItems.add();
            cell.name=first+"/"+last;
            var pt=Math.min(baseSize*s.pairSize,w*0.34,h*0.5);
            if(s.style[r1].size>0)pt=Math.min(pt,s.style[r1].size);
            if(s.style[r2].size>0)pt=Math.min(pt,s.style[r2].size);
            var leftPart=put(cell,first,r1,x,cy,w*0.42,h*0.73,pt,r1,true);
            var slashRole=r1===5?5:3;
            var slash=put(cell,"/",slashRole,x,cy,w*0.16,h*0.9,pt*1.22,slashRole,true);
            var rightPart=put(cell,last,r2,x,cy,w*0.42,h*0.73,pt,r2,true);
            var lb=leftPart.geometricBounds,sb=slash.geometricBounds,rb=rightPart.geometricBounds;
            var lw=lb[2]-lb[0],sw=sb[2]-sb[0],rw=rb[2]-rb[0];
            var gap=pt*0.04,dy=Math.min(h*0.105,pt*s.pairShift);
            leftPart.translate(-(sw+rw)/2-gap,dy);
            slash.translate((lw-rw)/2,0);
            rightPart.translate((lw+sw)/2+gap,-dy);
            return [leftPart,slash,rightPart];
        }
        // Illustrator point-text anchors are on the type baseline. Bounds
        // include descenders and are unsuitable for comparing font sizes.
        function digitBase(frame){
            if(!screen){
                try{
                    var a=frame.anchor;
                    if(a&&isFinite(a[1]))return Number(a[1]);
                }catch(ignore){}
            }
            var b=frame.geometricBounds;
            return b[3];
        }
        function alignWeek(parts,ref){
            if(!parts||!ref)return;
            var delta=digitBase(ref)-digitBase(parts[parts.length-1])+s.style[5].base;
            if(isFinite(delta)&&Math.abs(delta)>0.001)
                for(var i=0;i<parts.length;i++)parts[i].translate(0,delta);

        }
        function dateRole(mi,day,weekday){
            return dayStyle(s,y,mi,day,weekday);
        }
        var now=new Date(),mainWidth=s.bw,mainHeight=s.bh;
        var qHeights=[],qWidths=[],qUsed=0,qUnits=0;
        if(s.kind===1){
            for(var qi=0;qi<3;qi++){
                var qw=s.qPaint?number(s["qW"+qi],0,5000,"Ширина блока")*MM:0;
                var qh=s.qPaint?number(s["qH"+qi],0,5000,"Высота блока")*MM:0;
                if(qw>mainWidth+0.001)throw Error("Блок шире области между полями.");
                qWidths.push(qw||mainWidth);qHeights.push(qh);qUsed+=qh;
                if(!qh)qUnits+=qi===1?s.boost:1;
            }
            if(qUsed>3*mainHeight+0.001)throw Error("Блоки квартала не помещаются по высоте.");
            for(qi=0;qi<3;qi++)if(!qHeights[qi])qHeights[qi]=(3*mainHeight-qUsed)*(qi===1?s.boost:1)/qUnits;
            if(!screen||screen.all){
                var center=left+s.pitch/2;
                if(s.ad>0&&clean(s.adText))put(root,s.adText,1,center,topY-s.ad/2,s.pitch,s.ad,s.ad*0.42);
                if(s.trimCenter)line(root,center,topY,center,topY-3*MM);
                if(s.eye)shape(root,center-s.diam/2,topY-3*MM,s.diam,s.diam,s.line,s.weight,0,true);
            }
            topY-=s.reserved;
        }
        function tiny(parent,year,mo,x,yt,w,h){
            var it=positionMonth(year,mo);if(it.year<1||it.year>9999)return;
            if(s.workMode===1&&!s.federal[it.year]&&rf[it.year])s.federal[it.year]=workMap(it.year);
            var a=month(it.year,it.month,s.sun),u=w/7,v=h/(a.rows+1.4);
            put(parent,names[it.month]+" "+it.year,2,x+w/2,yt-v*0.6,w,v,v*0.64,2,true);
            for(var n=1;n<=a.n;n++){
                var ix=a.off+n-1,wd=mod(ix-s.sun);
                put(parent,n,2,x+(ix%7+0.5)*u,yt-(Math.floor(ix/7)+1.85)*v,u,v,Math.min(v*0.63,u*0.58),dayStyle(s,it.year,it.month,n,wd),true);
            }
        }
        function insertArea(parent,year,mo,x,yt,w,h){
            if(s.insert<=2){tiny(parent,year,mo+(s.insert===1?-1:1),x,yt,w,h);return;}
            if(s.insert===3&&!screen){
                var src=new File(s.logo);
                if(!clean(s.logo)||!src.exists)throw Error("Выберите изображение на вкладке «Вставки».");
                var img=d.placedItems.add();try{img.file=src;img.move(parent,ElementPlacement.PLACEATEND);}catch(e){try{img.remove();}catch(ignore){}throw e;}
                var sc=90*Math.min(w/img.width,h/img.height);img.resize(sc,sc);
                img.position=[x+(w-img.width)/2,yt-(h-img.height)/2];img.embed();return;
            }
            if(s.insert===5){for(var t=1;t<=3;t++)line(parent,x+w*0.06,yt-h*t/4,x+w*0.94,yt-h*t/4);return;}
            var text=s.insert===3?"LOGO / QR":s.promo;
            if(s.insert===6){
                var arr=[];
                for(var dd=1;dd<=days(year,mo);dd++)if(dateRole(mo,dd,mod(start(year,mo)+dd-1))===8||feast(mo,dd))
                    arr.push(dd+" "+(feast(mo,dd)||"Праздник"));
                text=arr.join(" · ");
            }
            if(text)put(parent,text,2,x+w/2,yt-h/2,w,h,h*0.33,2,true);
        }
        function cell(parent,back,mo,day,role,cx,cy,w,h,sz){
            var isToday=s.today&&y===now.getFullYear()&&mo===now.getMonth()&&day===now.getDate()&&role!==6;
            var bg=role===4||role===8||role===10?s.redPaper:s.paper;
            var extra=s.detail&&role!==6?extraText(s,y,mo,day):"";
            if(s.tile||isToday){
                var isRound=s.tile===1||isToday,ww=isRound?Math.min(w,h)*0.93:w*0.94,hh=isRound?ww:h*0.93;
                shape(back,cx-ww/2,cy+hh/2,ww,hh,isToday?s.todayInk:s.inverse?s.style[role].color:bg,0,s.tile===3?s.radius:0,isRound);
            }
            markDay(back,role,cx,cy,w,h);
            var frame=put(parent,s.zero?pad(day):day,role,cx,cy+(extra?h*0.13:0),w,extra?h*0.65:h,sz);
            if(s.inverse&&s.tile&&!isToday&&!(s.badge&&(role===7||role===8))){
                if(screen)frame.ink=bg;else frame.textRange.characterAttributes.fillColor=inkColor(bg);
            }
            if(extra)put(parent,extra,2,cx,cy-h*0.31,w,h*0.29,Math.min(sz*0.52,h*0.21),2,true);
            return frame;
        }
        function strip(parent,back,mo,x,yt,w,h,cap){
            var v=s.kind===4,table=s.kind===5,N=days(y,mo);
            var side=table?w*0.14:0,dx=v?w:(w-side)/31,step=v?h/33:h;
            put(parent,cap,1,x+(table?side:w)/2,yt-(table?h/2:v?step:h*0.16),table?side:w,table?h:v?step*2:h*0.32,v?step:table?h*0.42:h*0.25);
            for(var j=0;j<(table?31:N);j++){
                var leftX=x+side+(v?0:j*dx),top=yt-(v?(j+2)*step:table?0:h*0.33);
                var height=v?step:table?h:h*0.67;
                if(s.grid)shape(back,leftX,top,dx,height,s.line,s.weight,0,false);
                if(j>=N)continue;
                var wd=mod(start(y,mo)+j),role=dateRole(mo,j+1,wd);
                var labelW=v?dx*0.43:dx;
                var txt=labels[wd];
                if(s.abbr===1)txt=txt.toUpperCase();else if(s.abbr===2)txt=txt.charAt(0);else if(s.abbr>=3)txt=txt.toLowerCase()+(s.abbr===3?".":"");
                if(s.dual)txt=ruDays[wd]+"/"+"Mo Tu We Th Fr Sa Su".split(" ")[wd];
                if(!table)put(parent,txt,2,leftX+labelW/2,top-(v?height/2:height*0.21),labelW,v?height:height*0.4,Math.min(labelW*0.38,height*(v?0.48:0.3)),role,true);
                var dw=v?dx-labelW:dx,dh=table||v?height:height*0.6;
                cell(parent,back,mo,j+1,role,leftX+dx-dw/2,top-height+dh/2,dw,dh,Math.min(dw*0.53,dh*0.56));
            }
        }
        if(s.title&&(!screen||screen.all)){
            var title=String(s.kind===1?positionMonth(y,s.anchor).year:y);
            if(s.total)title+="  /  "+weeks(y)+(s.lang?" weeks":" недели");
            put(root,title,0,left+(s.w-2*s.margin)/2,topY-s.header*0.43,s.w-2*s.margin,s.header*0.85,s.header*0.58);
        }
        // Use the tallest month in each horizontal band for the pitch only.
        var bandRows=[],mi,band,needed;
        for(mi=0;mi<s.months.length;mi++){
            band=Math.floor(mi/s.cols);
            needed=month(s.months[mi].year,s.months[mi].month,s.sun).rows;
            if(s.compact&&needed===6)needed=5;
            if(!bandRows[band]||needed>bandRows[band])bandRows[band]=needed;
        }
        function alignHeadings(items){
            var smallest=1296,i,t,b,pt;
            for(i=0;i<items.length;i++){
                pt=Number(items[i].textRange.characterAttributes.size);
                if(pt>0&&pt<smallest)smallest=pt;
            }
            for(i=0;i<items.length;i++){
                t=items[i];
                if(Number(t.textRange.characterAttributes.size)>smallest+0.001){
                    b=t.geometricBounds;
                    var cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;
                    setPoints(t,smallest,2);
                    b=t.geometricBounds;
                    t.translate(cx-(b[0]+b[2])/2,cy-(b[1]+b[3])/2);
                }
            }
        }
        for(var index=0;index<s.months.length;index++){
            if(screen&&!screen.all&&screen.index!==index)continue;
            var m=s.months[index].month;
            y=s.months[index].year;
            var box=root.groupItems.add(),a=month(y,m,s.sun);
            box.name=names[m]+" "+y;blocks.push({group:box,month:m});
            var x=left+(s.pitch-s.bw)/2+(index%s.cols)*(s.pitch+s.gx),yt=topY-s.header-Math.floor(index/s.cols)*(s.bh+s.gy);
            if(s.kind===1){
                s.bh=qHeights[index];s.bw=qWidths[index];x=left+(s.pitch-s.bw)/2;
                yt=topY-s.header-index*s.gy;
                for(var z=0;z<index;z++)yt-=qHeights[z];
                if(s.bh<30)throw Error("Увеличьте высоту квартального блока.");
            }
            if(s.perpetual){
                a.off=mod(s.first+s.sun);a.n=28+s.length;a.rows=Math.ceil((a.n+a.off)/7);
                bandRows[0]=a.rows;
            }
            var back=box.groupItems.add();back.name="Оформление";
            if(screen&&!screen.all){screen.left=x;screen.top=yt;screen.w=s.bw;screen.h=s.bh;}
            var caption=s.perpetual?"Календарь":s.dual?RU[m]+" / "+EN[m]:names[m];
            if(s.upper)caption=caption.toUpperCase();
            if(s.monthNo)caption=pad(m+1)+"  "+caption;
            if(s.quarterTag)caption="Q"+(1+Math.floor(m/3))+"  "+caption;
            if(s.yearMonth)caption+=" "+y;
            if(s.kind>=3&&s.kind<=5){strip(box,back,m,x,yt,s.bw,s.bh,caption);continue;}
            var fold=s.compact&&a.rows===6,n=fold?5:a.rows,nc=s.numbers?8:7,cw=s.bw/nc;
            var mh=s.bh*0.185,dh=s.bh*0.115,available=s.bh-mh-dh-s.gapMonth-s.gapWeek;
            var ch=s.cellH||available/bandRows[Math.floor(index/s.cols)];
            if(ch<1||ch*n>available+0.001)throw Error("Мало места для "+names[m]+". Уменьшите интервалы или высоту ячейки.");
            var head=yt-mh-s.gapMonth,base=head-dh-s.gapWeek,offset=s.numbers?1:0,r,j,wd;
            if(s.divider&&s.numbers)line(box,x+cw,head,x+cw,base-n*ch);
            var lead=a.off,tail=fold?0:n*7-a.n-a.off,slots=Math.max(lead,tail);
            var slotRow=lead>=tail?0:n-1,slotCol=lead>=tail?0:7-tail;
            var inserting=s.insert&&slots>=(s.insert<=2?3:2);
            if(inserting)insertArea(box,y,m,x+(offset+slotCol)*cw,base-slotRow*ch,slots*cw,ch);
            if(s.monthBg||(s.kind===1&&s.qPaint))shape(back,x,yt,s.bw,mh,s.kind===1&&s.qPaint?s["qBg"+index]:s.monthBgInk,0,s.radius,false);
            if(s.daysBg)shape(back,x,head,s.bw,dh,s.daysBgInk,0,s.radius,false);
            if(s.stripes)for(r=1;r<n;r+=2)shape(back,x,base-r*ch,s.bw,ch,s.stripesInk,0,0,false);
            if(s.weekBg)for(j=0;j<7;j++){
                wd=mod(j-s.sun);
                if(s.workMode===1?wd>=5:s["wd"+wd])shape(back,x+(offset+j)*cw,base,cw,n*ch,s.weekBgInk,0,0,false);
            }
            if(s.border)shape(back,x,yt,s.bw,yt-base+n*ch,s.borderInk,s.borderWeight,s.radius,false);
            if(s.grid){
                var lines=box.groupItems.add();lines.name="Линии";
                if(s.grid===1){
                    var inset=s.bw*(1-s.ruleLength)/2;
                    line(lines,x+inset,base-s.ruleOffset,x+s.bw-inset,base-s.ruleOffset);
                }else for(r=0;r<=n;r++)line(lines,x,base-r*ch,x+s.bw,base-r*ch);
                if(s.grid===3){
                    line(lines,x,head,x+s.bw,head);
                    for(j=0;j<=nc;j++)line(lines,x+j*cw,head,x+j*cw,base-n*ch);
                }
            }
            var subtitle=s.subtitle;
            if(s.stats)subtitle+=(subtitle?" · ":"")+statistics(s,y,m);
            var titleWidth=s.mini?s.bw*0.54:s.bw;
            if(s.mini){
                tiny(box,y,m-1,x,yt,s.bw*0.22,mh);
                tiny(box,y,m+1,x+s.bw*0.78,yt,s.bw*0.22,mh);
            }
            var tf=put(box,caption,1,x+s.bw/2,yt-mh*(subtitle?0.33:0.5),titleWidth,mh*(subtitle?0.64:1),Math.min(mh*0.62,s.bw*0.12));
            if(s.kind===1&&s.qPaint){
                if(screen)tf.ink=s["qInk"+index];else tf.textRange.characterAttributes.fillColor=inkColor(s["qInk"+index]);
            }
            if(subtitle){
                var subFrame=put(box,subtitle,2,x+s.bw/2,yt-mh*0.81,titleWidth,mh*0.33,mh*0.2,2,true);
                if(s.kind===1&&s.qPaint){if(screen)subFrame.ink=s["qInk"+index];else subFrame.textRange.characterAttributes.fillColor=inkColor(s["qInk"+index]);}
            }
            var headings=box.groupItems.add();headings.name="Дни недели";
            var fs=Math.min(dh*0.56,cw*0.43),headingItems=[];
            if(s.numbers)headingItems.push(put(headings,s.lang?"W":"№",2,x+cw/2,head-dh/2,cw,dh,fs,5));
            for(j=0;j<7;j++){
                wd=mod(j-s.sun);
                var txt=labels[wd];
                if(s.abbr===1)txt=txt.toUpperCase();
                if(s.abbr===2)txt=txt.charAt(0);
                if(s.abbr===3||s.abbr===4)txt=txt.toLowerCase()+(s.abbr===3?".":"");
                if(s.dual)txt=ruDays[wd]+"/"+"Mo Tu We Th Fr Sa Su".split(" ")[wd];
                headingItems.push(put(headings,txt,2,x+(j+offset+0.5)*cw,head-dh/2,cw,dh,fs,s.accent&&(s.workMode===1?wd>=5:s["wd"+wd])?(s.saturday&&wd===5?10:4):2));
            }
            alignHeadings(headingItems);
            for(r=0;r<n;r++){
                var merged=fold&&r===4,weekParts=null,regularDate=null,firstDate=null,pairedDate=null;
                var week=iso(a.first+7*r+3+s.sun,y),cy=base-(r+0.5)*ch;
                var group=box.groupItems.add();group.name="Неделя "+week;
                var size=s.kind===2?Math.min(ch*0.24,cw*0.32):Math.min(ch*0.58,cw*0.54);
                var dayY=s.kind===2?cy+ch*0.29:cy,dayH=s.kind===2?ch*0.36:ch,dayW=s.kind===2?cw*0.54:cw;
                if(merged){
                    var nextWeek=iso(a.first+7*(r+1)+3+s.sun,y);
                    group.name="Недели "+week+"/"+nextWeek;
                    if(s.numbers)weekParts=pair(group,pad(week),pad(nextWeek),5,5,x+cw/2,cy,cw,ch,size*0.74);
                }else if(s.numbers)weekParts=[put(group,pad(week),5,x+cw/2,cy,cw,ch,size*0.74)];
                for(j=0;j<7;j++){
                    var day=r*7+j-a.off+1,role;
                    wd=mod(j-s.sun);
                    if(day<1||day>a.n){
                        if(!s.adj||(inserting&&slotRow===r&&j>=slotCol&&j<slotCol+slots))continue;
                        role=6;day=day<1?day+a.prev:day-a.n;
                    }else role=dateRole(m,day,wd);
                    var mid=x+(offset+j+(s.kind===2?0.31:0.5))*cw;
                    if(merged&&day+7<=a.n){
                        var role2=dateRole(m,day+7,wd);
                        markDay(back,role,mid-cw*0.27,cy+ch*0.06,cw*0.48,ch*0.76);
                        markDay(back,role2,mid+cw*0.27,cy-ch*0.06,cw*0.48,ch*0.76);
                        var parts=pair(group,day,day+7,role,role2,x+(offset+j+0.5)*cw,cy,cw,ch,size);
                        if(!pairedDate)pairedDate=parts[2];
                        continue;
                    }
                    var digit=cell(group,back,m,day,role,mid,dayY,dayW,dayH,size);
                    if(role!==6&&!firstDate)firstDate=digit;
                    if(role===3&&!regularDate)regularDate=digit;
                }
                alignWeek(weekParts,pairedDate||regularDate||firstDate);
            }
        }
        if(!screen){
            storePage(root,s,ab);
            return {group:root,rect:ab,anchor:s.anchor,blocks:blocks};
        }
    }
    function storePage(group,s,ab){
        var b=group.geometricBounds;
        if(!b)return;
        var lines=["CSA3",[ab[0],ab[1],s.w,s.h,b[0],b[1]].join(",")];
        for(var key in prefs)if(prefs.hasOwnProperty(key)&&!/^(outDir|eventPath|exceptions|logo|output|target)$/.test(key)){
            var val=prefs[key];
            if(s.splitPages){
                var cur=positionMonth(s.year,s.anchor);
                if(key==="from"||key==="to")val=cur.month;
                if(key==="year")val=cur.year;
                if(key==="extent")val=0;
            }
            lines.push(key+"="+encodeURIComponent(val));
        }
        group.note=lines.join("|");
    }
    function checkPages(pages,s,d){
        var small=0,rgb=0,beyond=0;
        function visit(group){
            var i,t;
            for(i=0;i<group.textFrames.length;i++){
                t=group.textFrames[i].textRange.characterAttributes;
                if(t.size+0.001<s.minPt)small++;
                if(t.fillColor.typename==="RGBColor")rgb++;
            }
            for(i=0;i<group.pathItems.length;i++){
                var p=group.pathItems[i];
                if((p.filled&&p.fillColor.typename==="RGBColor")||(p.stroked&&p.strokeColor.typename==="RGBColor"))rgb++;
            }
            for(i=0;i<group.groupItems.length;i++)visit(group.groupItems[i]);
        }
        for(var i=0;i<pages.length;i++){
            var item=pages[i],b=item.group.visibleBounds,a=item.rect;
            if(!b)continue;
            if(b[0]<a[0]-0.1||b[1]>a[1]+0.1||b[2]>a[2]+0.1||b[3]<a[3]-0.1)beyond++;
            visit(item.group);
        }
        var report=[];
        if(small)report.push("Текст меньше "+s.minPt+" пт — "+small);
        if(rgb)report.push("Объекты RGB — "+rgb);
        if(beyond)report.push("Выход за границы на листах — "+beyond);
        return !report.length||confirm("Проверка календаря\n"+report.join("\n")+"\nПродолжить создание?");
    }
    function outlineGroup(group){
        var texts=[];
        function gather(g){
            var i;
            for(i=0;i<g.textFrames.length;i++)texts.push(g.textFrames[i]);
            for(i=0;i<g.groupItems.length;i++)gather(g.groupItems[i]);
        }
        gather(group);
        for(var i=texts.length-1;i>=0;i--)texts[i].createOutline();
    }
    function exportPages(pages,s,d){
        var folder=new Folder(clean(s.outDir)),out=[],total=0;
        if(!folder.exists)throw Error("Выберите папку экспорта.");
        function nextFile(name,ext){
            var file=new File(folder.fsName+"/"+name+"."+ext),n=1;
            while(file.exists)file=new File(folder.fsName+"/"+name+"_"+(++n)+"."+ext);
            return file;
        }
        function saveOne(source,rect,name,w,h){
            var temp=null;
            try{
                temp=app.documents.add(d.documentColorSpace,w,h);
                var board=temp.artboards[0].artboardRect,copy=source.duplicate(temp.layers[0],ElementPlacement.PLACEATEND);
                copy.translate(board[0]-rect[0],board[1]-rect[1]);
                if(s.output===1||s.output===3){
                    var ai=new IllustratorSaveOptions();ai.pdfCompatible=true;
                    temp.saveAs(nextFile(name,"ai"),ai);total++;
                }
                if(s.output===2||s.output===3){
                    var pdf=new PDFSaveOptions();
                    pdf.preserveEditability=false;pdf.artboardRange="1";pdf.trimMarks=s.crop;
                    pdf.bleedLink=true;pdf.bleedOffsetRect=[s.bleed,s.bleed,s.bleed,s.bleed];
                    temp.saveAs(nextFile(name,"pdf"),pdf);total++;
                }
            }finally{if(temp)temp.close(SaveOptions.DONOTSAVECHANGES);d.activate();}
        }
        for(var j=0;j<pages.length;j++){
            var page=pages[j],dt=positionMonth(s.year,page.anchor);
            var basename="Calendar_"+dt.year;
            if(s.splitFiles&&!s.splitPages){
                for(var t=0;t<page.blocks.length;t++){
                    var a=page.blocks[t],rect=a.group.visibleBounds;
                    saveOne(a.group,[rect[0]-3*MM,rect[1]+3*MM],basename+"_"+pad(a.month+1),rect[2]-rect[0]+6*MM,rect[1]-rect[3]+6*MM);
                }
            }else saveOne(page.group,page.rect,basename+(s.splitPages?"_"+pad(dt.month+1):""),s.w,s.h);
        }
        alert("Сохранено файлов — "+total+"\n"+folder.fsName);
    }
    var config,mode;
    function submit(v){
        try{config=settings(v===3);if(config.output&&(!clean(config.outDir)||!(new Folder(config.outDir)).exists))throw Error("Укажите папку экспорта в разделе «Дополнительно → Печать».");if(config.warning&&!confirm(config.warning+"\nПродолжить?"))return;mode=v;
            var snapshot={},k;
            for(k in controls)if(controls.hasOwnProperty(k))snapshot[k]=String(value(k));
            prefs=snapshot;
            for(var j=0;j<tabList.length;j++)if(tabs.selection===tabList[j])lastTab=j;
            lastDeck=deck.selection.index;for(var u=0;u<proList.length;u++)if(proTabs.selection===proList[u])lastPro=u;
            lastExample=example.selection?example.selection.index:-1;
            lastPreset=presetList.selection?presetList.selection.index:-1;
            liveReady=false;
            win.close(1);}catch(e){alert(e.message);}
    }
    if(selectedData)action(foot,"Обновить выделенный",function(){submit(3);},178);
    create.text=selectedData?"Создать новый":"Создать";
    create.onClick=function(){submit(1);};preview.onClick=function(){submit(2);};
    function render(s,previewing){
        var d=null,layer=null,oldLayer=null,keep=false,oldCS=app.coordinateSystem;
        try{
            app.coordinateSystem=CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
            d=s.newDoc?app.documents.add(s.target===2?DocumentColorSpace.CMYK:DocumentColorSpace.RGB,s.w,s.h,s.splitPages?s.count:1):doc;
            oldLayer=d.activeLayer;
            layer=s.newDoc?oldLayer:d.layers.add();
            layer.name="Календарь "+s.year+" • "+RU[s.from]+(s.from===s.to?"":" – "+RU[s.to]);
            makeCalendar(d,layer,s);app.redraw();
            if(previewing){
                var p=new Window("dialog","Предпросмотр • "+s.year);
                p.add("statictext",undefined,"Оставить календарь? Окно можно переместить.");
                var buttons=row(p);buttons.add("button",undefined,"Оставить",{name:"ok"});
                buttons.add("button",undefined,"К настройкам",{name:"cancel"});
                if(p.show()!==1)return false;
            }
            if(s.inspect&&!checkPages(s.pages,s,d))return false;
            if(s.outline)for(var j=0;j<s.pages.length;j++){
                var markedGroup=s.pages[j].group,priorNote=String(markedGroup.note);
                outlineGroup(markedGroup);
                var fields=priorNote.split("|"),rect=fields[1].split(","),bounds=markedGroup.geometricBounds;
                rect[4]=bounds[0];rect[5]=bounds[1];fields[1]=rect.join(",");markedGroup.note=fields.join("|");
            }
            if(s.update)selectedData.group.hidden=true;
            keep=true;
            if(s.output)try{exportPages(s.pages,s,d);}catch(err){alert("Календарь создан. Экспорт остановлен. Проверьте уже сохранённые файлы.\n"+err);}
            return true;
        }finally{
            try{
                if(!keep&&d){
                    if(s.newDoc)d.close(SaveOptions.DONOTSAVECHANGES);
                    else if(layer){layer.remove();d.activeLayer=oldLayer;}
                    app.redraw();
                }
            }finally{app.coordinateSystem=oldCS;}
        }
    }
    if(startup>=0&&startup<ready.length&&!selectedData){
        presetList.selection=startup;applyTemplate(readyTemplate(startup));startup=-1;
    }
    enableLive();win.onShow=refresh;
    win.layout.layout(true);
    win.center();
    if(win.show()!==1||!config)return false;
    try{
        if(render(config,mode===2)){savePrefs();return false;}
    }catch(e){alert("Не удалось построить календарь.\n"+e+"\nСтрока "+e.line);}
    return true;
    }
    while(session()){}
}());
