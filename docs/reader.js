'use strict';
(()=>{
  const get=id=>document.getElementById(id);
  const make=(tag,txt,cls)=>{const e=document.createElement(tag);e.textContent=txt||'';if(cls)e.className=cls;return e};
  const button=(txt,fn,cls)=>{const el=make('button',txt,cls);el.type='button';el.onclick=fn;return el};
  const fold=s=>s.normalize('NFC').toLowerCase().replace(/[àáạảãâầấậẩẫăằắặẳẵ]/g,'a').replace(/[èéẹẻẽêềếệểễ]/g,'e').replace(/[ìíịỉĩ]/g,'i').replace(/[òóọỏõôồốộổỗơờớợởỡ]/g,'o').replace(/[ùúụủũưừứựửữ]/g,'u').replace(/[ỳýỵỷỹ]/g,'y').replace(/đ/g,'d');
  const mem={};
  function state(k,value){
    const key='wxw-KR2-'+k;
    try{if(value===undefined)return JSON.parse(localStorage.getItem(key)||'null');localStorage.setItem(key,JSON.stringify(value))}
    catch {if(value===undefined)return mem[k];mem[k]=value}
    return value;
  }
  // Use confident surface forms first. Ambiguous items get all three
  // instructions so the model can use the meaning and context as well.
  function studyKind(source){
    const s=source.trim().normalize('NFC').replace(/[‐‑‒–—−]/g,'-').replace(/^(?:[0-9]+[.)]|[•·])\s+/,'');
    if(!/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(s))return 'auto';
    const marker=/^(?:(?:안|못)\s+)?(?:Adj|Adv|[NAVS])(?:\s*[/+·,]\s*(?:Adj|Adv|[NAVS]))*(?=$|[-~～+(（\s가-힣ㄱ-ㅎ])/;
    if(marker.test(s)||/^(?:[-~～]|[(（](?:으|이|스|느|아|어|ㄴ|ㄹ)[)）]|[ㄹㄴㅂ]\s|(?:은\/는|이\/가|을\/를|과\/와|아\/어|아요\/어요|는지\/은지)(?:$|[\s-]))/.test(s))return 'grammar';
    if(/^(?:기 때문에|기 전에|기 위해서?|기 쉽다|고 싶다|고 있다|고 나서|아야 하다|어야 하다|는 것 같다|는 동안|는 중이다|을 수 있(?:다|어요)|도록 하다|지 않다|지 말다)$/.test(s))return 'grammar';
    if(/[.?!。？！…]["'”’」)]*$/.test(s))return 'sentence';
    if(/(?:합니다|습니다|입니다|입니까|아요|어요|해요|는데요|세요|네요|거든요|이에요|예요|할까요|했어|했니|했죠|할게요|겠다|했다|였다|었다|았다|한다|는다|간다|온다|갔다|됐다)$/.test(s))return 'sentence';
    if(/\s/.test(s))return /(?:나요|까요|지요|죠|군요|잖아|구나)$/.test(s)?'sentence':'auto';
    if(/^(?:괜찮아|고마워|미안해|안녕하세요|감사합니다|어서오세요)$/.test(s))return 'sentence';
    if(/^(?:와요|봐요|줘요|갈래요|먹을래요|좋죠|갑니다|갑시다|잘했어)$/.test(s))return 'sentence';
    if(/^[가-힣]+다$/.test(s)||/^(?:단어|[가-힣]+국어|영어|언어|용어|외래어|문어|구어)$/.test(s))return 'word';
    if(/^[가-힣]+$/.test(s)&&!/(?:요|죠|니|까|지|어|아|해|자|네|라|군|야|게|면|고|서|는|은|을|를)$/.test(s))return 'word';
    return 'auto';
  }
  function studyTip(source,meaning){
    const label={
      word:'Từ vựng · Nghĩa, từ loại, cách dùng và một ví dụ kèm bản dịch.',
      grammar:'Ngữ pháp · Nghĩa, cách chia, ngữ cảnh và một ví dụ kèm bản dịch.',
      sentence:'Câu hoàn chỉnh · Sửa câu gốc dưới 9,5/10 cho tự nhiên. Viết lại trọn câu đã sửa. Liệt kê mọi từ và tách riêng cấu trúc.'+(meaning?' Chỉ sửa bản dịch nếu sai nghĩa.':''),
      auto:'Tự phân biệt từ vựng, mẫu ngữ pháp và câu hoàn chỉnh dựa vào ngữ cảnh.'
    };
    return label[studyKind(source)]+' Phân biệt văn nói, văn viết và văn cổ.'+(meaning?' Gửi cả bản dịch đang ẩn.':'');
  }
  // The four plain-text values also work in the 3.5 online reader.
  function defaultInstructions(key){
    if(key==='ko')return [
      '아래 학습 항목을 보고 낱말, 문법 표현, 완전한 문장 중 하나만 골라 해당 지시에 따라 베트남어로 간결하게 답하세요. 분류 과정은 쓰지 마세요. 활용된 짧은 문장도 문장입니다.',
      '첫 줄에는 “Cách dùng — …” 형식으로 원문 전체의 문체를 베트남어로 짧게 밝히세요. 구어체, 문어체, 구어체와 문어체 모두, 고어체 중에서 고르세요. 문맥이 부족하면 판단하기 어렵다고 하세요. 현대의 격식체나 높임말을 고어체로 보지 마세요. 그다음 아래 지시를 따르세요.',
      '① 낱말(사전형 포함) — 기본형, 문맥에 맞는 베트남어 뜻, 품사, 언제 어떻게 쓰는지, 자연스러운 한국어 예문 한 개와 베트남어 번역을 적으세요.',
      '② 문법 표현 — 전체 형태를 유지하고 뜻, 결합 방법과 활용(받침·ㄹ 받침에 따른 차이는 해당할 때만), 사용 상황, 자연스러운 한국어 예문 한 개와 베트남어 번역을 적으세요. 단어별로 쪼개지 마세요.',
      '③ 완전한 문장 — 이 문체와 상황에서 원어민이 실제로 쓰는 표현인지 생각하고 한국어 문장 자체의 자연스러움을 10점 만점으로 속으로만 평가하세요. 9.5/10 미만이면 뜻이 통해도 어색한 표현, 어순, 문법을 자연스럽게 다듬으세요. 원래 뜻과 말투, 높임 정도를 유지하세요. 9.5/10 이상이면 고치거나 대안을 제시하지 마세요. 고칠 때는 “기존 표현 → 수정 표현”과 이유 한 줄을 쓴 다음, “Bản sửa” 아래에 수정한 한국어 문장 전체를 처음부터 끝까지 생략 없이 다시 쓰세요. 수정 여부와 관계없이 원문을 분석한 두 항목을 반드시 따로 쓰세요. “Từ mới”에는 쉬운 단어, 대명사, 부사도 빠뜨리지 말고 원문의 모든 단어를 순서대로 한 줄에 하나씩 “한국어 기본형 — 문맥에 맞는 베트남어 뜻”으로 적으세요. “Cấu trúc”에는 조사, 어미, 문법 표현을 어휘와 분리하고 축약형을 풀어 한 줄에 하나씩 “문장 속 형태 → 문법 원형 — 이 문장에서의 기능과 뜻”으로 적으세요. 고칠 필요가 없으면 첫 줄 다음에 이 두 항목만 쓰세요. 점수, 예문, 문장 전체 번역은 생략하세요. “Từ mới”와 “Cấu trúc” 항목 모두 TOPIK 범위를 적용하세요. “Từ mới”에서는 각 단어 뒤에 자주 쓰이는 급수를 “[TOPIK 1–2]”처럼 적고, “Cấu trúc”에서는 각 조사, 어미, 문법 표현 뒤에도 같은 형식의 급수를 적으세요. 여러 급수에서 널리 쓰이는 단어와 구조는 “[TOPIK 1–6]”으로 적을 수 있습니다. 고급 특수어와 고급 구조는 “[TOPIK 5–6]”처럼 알맞은 좁은 범위만 적으세요. 근거가 부족하면 “[TOPIK 미확정]”이라고 쓰고 추측하지 마세요. “Từ mới”와 “Cấu trúc” 모두 TOPIK 표기를 빠뜨리지 마세요.'
    ].join('\n');
    const translated=key.endsWith('Vi'),korean=key==='koVi';
    const language=korean?'tiếng Hàn':'bằng ngôn ngữ gốc';
    return [
      'Trả lời ngắn bằng tiếng Việt. Tự phân biệt từ vựng, mẫu ngữ pháp và câu hoàn chỉnh'+(translated?' dựa vào cả câu gốc và nghĩa tiếng Việt':'')+'. Chỉ áp dụng một mục phù hợp, không trình bày cách phân loại. Câu ngắn đã chia đuôi vẫn có thể là câu hoàn chỉnh.',
      'Dòng đầu luôn ghi “Cách dùng — …” cho toàn bộ từ, mẫu hoặc câu gốc. Chọn “văn nói”, “văn viết”, “cả văn nói và văn viết” hoặc “văn cổ”. Nếu thiếu căn cứ, ghi “chưa đủ ngữ cảnh”. Chỉ ghi văn cổ khi thực sự là lối dùng thời xưa. Văn trang trọng, kính ngữ hay từ ít gặp chưa đủ để kết luận là văn cổ. Sau dòng này, làm theo yêu cầu dưới đây.',
      '① Từ vựng (kể cả dạng từ điển) — Ghi từ gốc, nghĩa tiếng Việt phù hợp'+(translated?' với nghĩa đã cho':'')+', từ loại và cách dùng. Cho đúng một ví dụ '+language+' tự nhiên kèm bản dịch tiếng Việt.',
      '② Mẫu ngữ pháp — Giữ nguyên toàn bộ ký hiệu. Giải thích nghĩa, cách kết hợp và cách chia'+(korean?' (nêu quy tắc có hoặc không có 받침 và trường hợp ㄹ nếu liên quan)':'')+', hoàn cảnh sử dụng. Cho đúng một ví dụ '+language+' tự nhiên kèm bản dịch tiếng Việt. Không tách mẫu thành từng từ.',
      '③ Câu hoàn chỉnh — Chấm thầm độ tự nhiên của riêng câu '+(korean?'tiếng Hàn':'gốc')+' theo thang 10, dựa trên cách người bản ngữ dùng trong văn phong và tình huống đó. Dưới 9,5/10, hãy sửa cho tự nhiên cả khi chỉ hơi gượng và vẫn đúng nghĩa. Giữ nguyên ý, giọng điệu và mức lịch sự. Từ 9,5/10 trở lên, giữ nguyên câu gốc, không đề xuất cách nói khác.'+
      (translated?' Đánh giá bản dịch tiếng Việt riêng, không tính vào điểm câu gốc. Chỉ sửa tiếng Việt nếu sai nghĩa, bất kể điểm câu gốc. Giữ nguyên bản dịch đúng nghĩa dù đảo trật tự hoặc hơi gượng.':'')+
      ' Nếu cần sửa, ghi “phần cũ → phần mới” và lý do trong một dòng. Sau đó, dưới mục “Bản sửa”, viết lại trọn vẹn câu đã sửa từ đầu đến cuối, cả những phần giữ nguyên.'+
      (translated?' Chỉ viết lại câu cần sửa. Nếu chỉ bản dịch sai, viết lại toàn bộ câu tiếng Việt. Nếu cả hai cần sửa, viết đủ hai câu, mỗi câu một dòng.':'')+
      ' Dù có sửa hay không, luôn phân tích câu gốc thành hai mục riêng, mỗi mục có tiêu đề trên một dòng. “Từ mới” — Liệt kê tất cả các từ trong câu theo thứ tự xuất hiện, kể cả từ cơ bản, đại từ và phó từ. Mỗi dòng ghi “'+(korean?'từ Hàn dạng gốc':'từ gốc')+' — nghĩa tiếng Việt trong câu”. “Cấu trúc” — '+(korean?'Tách trợ từ, đuôi từ và mẫu ngữ pháp khỏi từ vựng. Giải rõ dạng rút gọn.':'Tách riêng các cấu trúc ngữ pháp và giải rõ dạng rút gọn.')+' Mỗi dòng ghi “dạng trong câu → mẫu ngữ pháp — chức năng và nghĩa trong câu”. Chỉ nêu cấu trúc có trong câu. Nếu không cần sửa, sau dòng cách dùng chỉ ghi hai mục này. Không hiện điểm, nhận xét thêm hoặc ví dụ. Phạm vi TOPIK áp dụng cho cả mục “Từ mới” và “Cấu trúc”. Ở “Từ mới”, với mỗi từ ghi thêm phạm vi cấp độ thường gặp theo dạng “[TOPIK 1–2]”. Ở “Cấu trúc”, với mỗi trợ từ, đuôi từ hoặc mẫu ngữ pháp cũng ghi phạm vi theo dạng đó. Từ thông dụng xuyên suốt các cấp có thể ghi “[TOPIK 1–6]”. Từ hoặc cấu trúc đặc thù cấp cao chỉ ghi phạm vi hẹp phù hợp, chẳng hạn “[TOPIK 5–6]”. Nếu không đủ căn cứ, ghi “[TOPIK chưa xác định]”, không tự đoán. Luôn ghi nhãn TOPIK trong cả “Từ mới” và “Cấu trúc”.'
    ].join('\n');
  }
  function studyPrompt(source,meaning='',copy=null){
    const ko=source.trim(),vi=meaning?.trim()||'';
    const korean=/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(ko);
    const key=(korean?'ko':'other')+(vi?'Vi':'');
    let instructions=copy?.webBuild>=391&&copy[key]||defaultInstructions(key);
    // Keep the complete Format 01 rubric. Do not shorten it by detected item type,
    // because the response must always contain both Từ mới and Cấu trúc,
    // including TOPIK ranges for both sections.
    const label=korean?(vi?'Tiếng Hàn: ':''):'Nguyên văn: ';
    return instructions+'\n\n'+label+ko+(vi?'\nTiếng Việt: '+vi:'');
  }
  // Only plain learning text is read from the published WXW site.
  // Row selection, language choice and the send gesture stay in this code.
  let lessonCopy=null,readingCopy=null,lastCopy=0;
  function loadCopy(){
    if(!['https://ys20phgg.web.app/','https://ys20phgg.web.app/index.html','https://wxwshaco.web.app/','https://wxwshaco.web.app/index.html','https://vakyler230502-creator.github.io/wxw-korean-learning/','https://vakyler230502-creator.github.io/wxw-korean-learning/index.html'].includes(location.origin+location.pathname) ||
        new URLSearchParams(location.search).has('link'))return Promise.resolve(null);
    if(readingCopy)return readingCopy;
    if(lessonCopy&&Date.now()-lastCopy<30000)return Promise.resolve(lessonCopy);
    readingCopy=(async()=>{
      try{
        const response=await fetch('https://vakyler230502-creator.github.io/wxw-korean-learning/prompts.json?m='+Math.floor(Date.now()/60000),
          {cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(5000)});
        if(!response.ok||Number(response.headers.get('content-length'))>32000)return lessonCopy;
        const raw=await response.text();
        if(raw.length>16000)return lessonCopy;
        const data=JSON.parse(raw);
        if(data?.schema!==1||!Number.isSafeInteger(data.webBuild)||data.webBuild<391||
            !['ko','koVi','other','otherVi','tip'].every(k=>{
              const s=data[k];
              return typeof s==='string'&&s.trim().length>0&&s.length<=(k==='tip'?260:2800)&&
                !/[\x00-\x09\x0b-\x1f<>]|https?:\/\/|www\.|[\u202a-\u202e\u2066-\u2069]/i.test(s);
            }))return lessonCopy;
        if(!lessonCopy||data.webBuild>=lessonCopy.webBuild)lessonCopy=data;
        lastCopy=Date.now();
      }catch{}
      return lessonCopy;
    })().finally(()=>{readingCopy=null});
    return readingCopy;
  }
  function onlineQuestion(source,meaning=''){
    return studyPrompt(source,meaning,lessonCopy);
  }
// Shared between the packaged reader, the web reader and WXW exports.
function wxwFormatCore(){
  const defaults=[
    ['Kiểm tra câu','Tự nhận diện từ vựng, mẫu ngữ pháp và câu hoàn chỉnh. Nêu văn nói, văn viết hay văn cổ. Sửa câu gốc dưới 9,5/10 cho tự nhiên, chỉ sửa bản dịch khi sai nghĩa. Nêu lý do và viết lại trọn câu đã sửa. Dù có sửa hay không, liệt kê tất cả các từ trong “Từ mới” và tách riêng ngữ pháp trong “Cấu trúc”. Phạm vi TOPIK áp dụng cho cả mục “Từ mới” và “Cấu trúc”. Ở “Từ mới”, với mỗi từ ghi thêm phạm vi cấp độ thường gặp theo dạng “[TOPIK 1–2]”. Ở “Cấu trúc”, với mỗi trợ từ, đuôi từ hoặc mẫu ngữ pháp cũng ghi phạm vi theo dạng đó. Từ thông dụng xuyên suốt các cấp có thể ghi “[TOPIK 1–6]”. Từ hoặc cấu trúc đặc thù cấp cao chỉ ghi phạm vi hẹp phù hợp, chẳng hạn “[TOPIK 5–6]”. Nếu không đủ căn cứ, ghi “[TOPIK chưa xác định]”, không tự đoán. Luôn ghi nhãn TOPIK trong cả “Từ mới” và “Cấu trúc”.'],
    ['Ngữ pháp','Phân tích ngữ pháp tiếng Hàn bằng tiếng Việt. Tách các thành phần chính, nêu nghĩa, chức năng và cách chia của cấu trúc trong ngữ cảnh. Nếu là một mẫu, giữ nguyên ký hiệu. Cho một ví dụ tự nhiên kèm bản dịch.'],
    ['Từ vựng','Liệt kê từ và cụm từ đáng học bằng tiếng Việt. Ghi dạng gốc, từ loại và nghĩa trong ngữ cảnh. Với từ Hán Hàn, chỉ ghi chữ Hán nếu chắc chắn. Thêm từ gần nghĩa hoặc trái nghĩa khi hữu ích.'],
    ['Cách dùng','Người Hàn có thực sự dùng cách diễn đạt này không? Trả lời ngắn bằng tiếng Việt. Phân biệt văn nói, văn viết, cả hai hoặc văn cổ, mức lịch sự và tình huống dùng. Cho một ví dụ tự nhiên kèm bản dịch.'],
    ['Đặt câu','Đặt 5 câu tiếng Hàn tự nhiên trong các tình huống khác nhau, dùng từ hoặc mẫu ngữ pháp chính của mục sau. Ngay dưới mỗi câu ghi bản dịch tiếng Việt.'],
    ['Phân tích dịch','Phân tích cách dịch từ tiếng Hàn sang tiếng Việt theo từng cụm. Giải thích ngắn cách nối ý và trật tự từ. Nếu có bản dịch, chỉ sửa khi sai nghĩa. Nếu chưa có, đề xuất một bản dịch tự nhiên.'],
    ['So sánh','So sánh từ hoặc cấu trúc chính với một cách diễn đạt gần nghĩa mà người học hay nhầm. Giải thích bằng tiếng Việt sự khác nhau về sắc thái, ngữ cảnh và khả năng thay thế. Cho mỗi cách một ví dụ tiếng Hàn kèm bản dịch.']
  ];
  const preset=id=>typeof id==='string'&&/^0[1-7]$/.test(id);
  const custom=id=>typeof id==='string'&&/^f[a-f0-9]{24}$/.test(id);
  const valid=(s,n)=>typeof s==='string'&&s.length<=n&&!!s.trim()&&!/[\x00-\x08\x0b-\x1f\u202a-\u202e\u2066-\u2069]/.test(s);
  function entry(id,x){
    if(!custom(id)||!x)return null;
    if(!valid(x.name,30)||/[\n\t]/.test(x.name)||!valid(x.text,2000)||!Number.isSafeInteger(x.created)||x.created<0)return null;
    return {name:x.name.trim(),text:x.text.trim(),created:x.created};
  }
  function clean(data){
    const items={};
    for(const [id,raw] of Object.entries(data?.items||{})){
      const v=entry(id,raw);if(v)items[id]=v;
    }
    return {items,selected:preset(data?.selected)||custom(data?.selected)&&items[data.selected]?data.selected:'01'};
  }
  function list(data){
    const rows=defaults.map(([name,text],i)=>{
      return {id:'0'+(i+1),name,text,created:0};
    });
    const extra=Object.entries(data.items).filter(([k])=>custom(k)).map(([id,v])=>({id,...v})).sort((a,b)=>a.created-b.created||a.id.localeCompare(b.id));
    extra.forEach((row,i)=>{row.number=String(i+8).padStart(2,'0')});
    return rows.concat(extra);
  }
  function apply(data,raw){
    const id=raw?.id,type=raw?.type;
    if(!custom(id)&&!(preset(id)&&type==='select'))return null;
    const items={...data.items};
    let selected=data.selected,value=null;
    if(type==='select'){
      if(!list(data).some(x=>x.id===id))return null;
      selected=id;
    }else if(type==='put'){
      value=entry(id,raw.value);
      if(!value)return null;
      items[id]=value;selected=id;
    }else if(type==='remove'){
      if(!items[id])return null;
      delete items[id];
      if(id===selected)selected='01';
    }else return null;
    return {next:{items,selected},op:{type,id,value},selection:selected!==data.selected||type==='select'||type==='put'?selected:null};
  }
  function suffix(source,vi){
    const ko=source.trim(),meaning=vi?.trim()||'';
    return '\n\n'+(/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(ko)?'Tiếng Hàn: ':'Nguyên văn: ')+ko+(meaning?'\nTiếng Việt: '+meaning:'');
  }
  return {defaults,preset,custom,valid,entry,clean,list,apply,suffix};
}


const formats=(()=>{
  const core=wxwFormatCore(),key='wxw-study-formats-v1';
  const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x};
  const btn=(label,fn,css)=>{const b=el('button',label,css);b.type='button';b.onclick=fn;return b};
  function local(){
    try{return core.clean(JSON.parse(localStorage.getItem(key)))}catch{return core.clean()}
  }
  let data=local(),cloud=null,status='',mountPoint,dialog,editor,showAccount,scope=0,memory=false;
  const rows=()=>core.list(data),selected=()=>rows().find(v=>v.id===data.selected)||rows()[0];
  const title=v=>(v.number||v.id)+' · '+v.name;
  const localStatus=()=>memory?'Chỉ lưu tạm trong tab này':cloud?status==='ok'?'Đã đồng bộ':status==='busy'?'Đang lưu…':status==='error'?'Chưa đồng bộ · Kiểm tra kết nối':'Đang kết nối…':'Lưu trên máy';
  const uid=()=>'f'+Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');
  function draw(){
    if(mountPoint){
      const {picker}=mountPoint;
      const opts=rows().map(v=>new Option(title(v),v.id));
      opts.push(new Option(rows().length===7?'08 · Tùy chỉnh…':'＋ Thêm format…','add'),new Option('Quản lý format…','edit'),new Option('Tài khoản…','connect'));
      picker.replaceChildren(...opts);picker.value=data.selected;
      picker.title='Format '+title(selected())+' · '+localStatus();
      mountPoint.box.dataset.active=data.selected;
    }
    if(editor)editor.status.textContent=localStatus();
  }
  function refresh(){
    draw();
    document.dispatchEvent(new Event('wxw-formats-changed'));
  }
  function edit(raw){
    const change=core.apply(data,raw);if(!change)return false;
    if(cloud){
      const prev=data,save=cloud;
      data=change.next;
      try{if(save(change)===false){data=prev;return false}}catch{data=prev;return false}
    }else{
      data=change.next;
      try{localStorage.setItem(key,JSON.stringify(data));memory=false}catch{memory=true}
    }
    refresh();return true;
  }
  function attach(values,send,tag){
    const changed=!!send!==!!cloud;
    if(changed){
      scope++;if(dialog?.open)dialog.close();dialog?.replaceChildren();editor=null;
    }
    status=tag||'';cloud=send||null;
    if(cloud)memory=false;
    const next=cloud?core.clean(values):local();
    if(changed||JSON.stringify(next)!==JSON.stringify(data)){data=next;refresh()}
    else if(mountPoint){mountPoint.picker.title='Format '+title(selected())+' · '+localStatus();if(editor)editor.status.textContent=localStatus()}
  }
  // Keep the form inside the visible viewport even while pinching or panning.
  let editorBound=false;
  function fitEditor(){
    const vv=window.visualViewport;
    if(!dialog)return;
    const ratio=vv?.scale||1;
    const width=(vv?.width||innerWidth)*ratio;
    const height=(vv?.height||innerHeight)*ratio;
    const x=(vv?.offsetLeft||0)+(vv?.width||innerWidth)/2;
    const y=(vv?.offsetTop||0)+(vv?.height||innerHeight)/2;
    Object.assign(dialog.style,{
      margin:'0',inset:'auto',top:y+'px',left:x+'px',transformOrigin:'0 0',
      transform:'scale('+(1/ratio)+') translate(-50%,-50%)',
      width:Math.max(190,Math.min(376,width-26))+'px',
      maxHeight:Math.max(96,Math.min(476,height-36))+'px',
      borderRadius:'14px',overscrollBehavior:'contain',overflowY:'auto',overflowX:'hidden'
    });
    const body=dialog.firstElementChild;
    if(body){
      body.style.gap='9px';body.style.padding='14px 16px';
      body.querySelector('h2').style.fontSize='17px';
      body.querySelector('.wxwf-footer').style.paddingTop='7px';
      const ta=body.querySelector('textarea');
      ta.style.fontSize='14px';ta.style.lineHeight='1.35';
      ta.rows=ta.readOnly?3:4;
      for(const field of body.querySelectorAll('select,button,input,textarea')){
        field.style.padding=field.classList.contains('wxwf-x')?'3px 7px':'6px 9px';
      }
      const hint=body.querySelector('.wxwf-note');hint.style.fontSize='12px';
      if(ta.readOnly){
        const label=ta.closest('label');
        label.style.fontSize='12px';label.style.fontWeight='500';
        const nameField=body.querySelector('input').closest('label');
        nameField.hidden=true;nameField.style.display='none';
      }
    }
    if(!editorBound){
      editorBound=true;
      let frame=0;
      const refreshPosition=()=>{
        if(dialog?.open&&!frame)frame=requestAnimationFrame(()=>{frame=0;if(dialog?.open)fitEditor()});
      };
      vv?.addEventListener('resize',refreshPosition,{passive:true});
      vv?.addEventListener('scroll',refreshPosition,{passive:true});
      window.addEventListener('resize',refreshPosition,{passive:true});
    }
  }


  function openEditor(id){
    if(!dialog){
      dialog=el('dialog',null,'wxwf-dialog');dialog.lang='vi';dialog.setAttribute('aria-labelledby','wxwf-title');
      document.body.append(dialog);
    }
    const startScope=scope,locked=core.preset(id),old=data.items[id],isNew=id==='add',record=rows().find(x=>x.id===id);
    const panel=el('div',null,'wxwf-panel'),header=el('div',null,'wxwf-head'),heading=el('h2','Format ChatGPT');
    heading.id='wxwf-title';
    const close=btn('×',()=>{if(!changed()||confirm('Bỏ các thay đổi chưa lưu?'))dialog.close()},'wxwf-x');close.setAttribute('aria-label','Đóng');
    header.append(heading,close);
    const nav=el('div',null,'wxwf-nav'),choose=el('select');choose.setAttribute('aria-label','Chọn format để sửa');
    for(const r of rows())choose.add(new Option(title(r),r.id));
    if(isNew)choose.add(new Option(String(rows().length+1).padStart(2,'0')+' · Tùy chỉnh','add'));
    choose.value=id;
    const next=btn('＋ Thêm',()=>go('add'),'wxwf-add');
    next.disabled=isNew;
    nav.append(choose,next);
    const name=el('input'),text=el('textarea'),fields=el('div',null,'wxwf-fields');
    name.placeholder='Ví dụ, Luyện phỏng vấn';text.placeholder='Bạn muốn ChatGPT trả lời thế nào?';
    name.maxLength=30;text.maxLength=2000;name.value=record?.name||'';text.value=record?.text||'';
    name.readOnly=locked;text.readOnly=locked;text.rows=5;
    const field=(title,input)=>{const l=el('label',title);l.append(input);return l};
    fields.append(field('Tên ngắn',name),field(locked?'Quy tắc cố định':'Lệnh cho ChatGPT',text));
    const hint=el('p',locked?'Mẫu 01–07 được cố định. Bấm ＋ Thêm để tạo mẫu riêng từ số 08.':'WXW tự thêm câu gốc và bản dịch nếu có, kể cả khi đang ẩn.','wxwf-note');
    const error=el('p','','wxwf-error');error.setAttribute('role','alert');
    const actions=el('div',null,'wxwf-actions'),foot=el('div',null,'wxwf-footer'),status=el('span',localStatus());
    editor={status};
    const changed=()=>!locked&&(name.value!==(record?.name||'')||text.value!==(record?.text||''));
    function go(to){if(changed()&&!confirm('Bỏ các thay đổi chưa lưu?')){choose.value=id;return}openEditor(to)}
    dialog.oncancel=e=>{if(changed()&&!confirm('Bỏ các thay đổi chưa lưu?'))e.preventDefault()};
    choose.onchange=()=>go(choose.value);
    function commit(op){
      if(startScope!==scope||JSON.stringify(old)!==JSON.stringify(data.items[id])){error.textContent='Mẫu đã thay đổi trên thiết bị khác. Mở lại để xem bản mới.';return}
      if(!edit(op)){error.textContent='Chưa lưu được. Kiểm tra kết nối và thử lại.';return}
      dialog.close();mountPoint?.picker.focus({preventScroll:true});
    }
    if(!isNew&&!locked)actions.append(btn('Xóa',()=>{
      if(confirm('Xóa format “'+record.name+'”?'+''))commit({type:'remove',id});
    },'wxwf-danger'));
    const save=btn(locked?'Dùng '+id:'Lưu và dùng',()=>{
      if(locked){commit({type:'select',id});return}
      const n=name.value.trim(),t=text.value.trim();
      if(!core.valid(n,30)||!core.valid(t,2000)){error.textContent='Nhập tên và câu lệnh hợp lệ.';(!n?name:text).focus();return}
      if(rows().some(v=>v.id!==id&&v.name.toLowerCase()===n.toLowerCase())){error.textContent='Tên format này đã có. Hãy đặt tên khác.';name.focus();return}
      commit({type:'put',id:isNew?uid():id,value:{name:n,text:t,created:record?.created??Date.now()}});
    },'wxwf-save');
    actions.append(save);
    foot.append(status,btn('Tài khoản',()=>{if(!changed()||confirm('Bỏ các thay đổi chưa lưu?')){dialog.close();showAccount()}}));
    panel.append(header,nav,fields,hint,error,actions);
    const extras=el('div',null,'wxwf-extras');
    if(cloud){
      const guests=core.list(local()).filter(x=>core.custom(x.id)&&!rows().some(y=>y.text===x.text));
      if(guests.length)extras.append(btn('Nhập mẫu trên máy ('+guests.length+')',()=>{
        if(!confirm('Thêm '+guests.length+' mẫu trên máy vào tài khoản này dưới dạng bản sao?'))return;
        for(const [i,r] of guests.entries())edit({type:'put',id:uid(),value:{name:r.name,text:r.text,created:Date.now()+i}});
        dialog.close();
      }));
    }
    panel.append(extras,foot);
    dialog.replaceChildren(panel);
    fitEditor();
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
    (isNew?name:choose).focus({preventScroll:true});
  }
  function mount(tools,chat,account){
    if(!tools||!chat||tools.querySelector('.wxwf'))return;
    showAccount=account;
    const box=el('div',null,'wxwf'),picker=el('select');picker.id='wxw-format';picker.setAttribute('aria-label','Format ChatGPT');
    const pencil=btn('✎',()=>openEditor(data.selected),'wxwf-pencil');
    pencil.title='Thêm, sửa hoặc xóa format';pencil.setAttribute('aria-label',pencil.title);
    box.append(picker,pencil);tools.insertBefore(box,chat);mountPoint={picker,box};draw();
    picker.onchange=()=>{
      const id=picker.value;picker.value=data.selected;
      if(id==='add'||id==='edit')return openEditor(id==='add'?'add':data.selected);
      if(id==='connect')return showAccount();
      if(!edit({type:'select',id}))draw();
    };
  }
  window.addEventListener('storage',event=>{if(!cloud&&event.key===key)attach(null,null,'')});
  function question(source,vi,original){
    const row=selected();
    return row.id==='01'?original():row.text+core.suffix(source,vi);
  }
  return {mount,attach,edit,core,snapshot:()=>data,active:()=>data.selected,question,
    legacy:()=>data.selected!=='01'&&document.documentElement.dataset.wxwFormats!=='1'};
})();


  function question([ko,vi]){return formats.question(ko,vi,()=>onlineQuestion(ko,vi))}
  // Fixed and sticky bars normally follow the layout viewport. On pinch
  // zoom the part the learner sees can move independently of that viewport.
  function pinLessonBar(bar){
    const view=window.visualViewport;
    if(!view)return ()=>{};
    let previous='',frame=0;
    const original=bar.style.cssText;
    const initialDpr=window.devicePixelRatio||1;
    function align(){
      frame=0;
      const scale=view.scale||1;
      const left=view.offsetLeft,top=view.offsetTop;
      if(!view.width)return;
      const pageZoom=Math.max(1,(window.devicePixelRatio||1)/initialDpr);
      const key=[left,top,view.width,scale,pageZoom].join('/');
      if(previous===key)return;
      previous=key;
      if(scale===1&&!left&&!top&&pageZoom===1){
        bar.style.cssText=original;
        return;
      }
      // Use CSS zoom for desktop zoom so the bar never adds horizontal
      // overflow. Pinch pan offsets are measured in layout CSS pixels.
      const ratio=CSS.supports('zoom','1')?pageZoom:1;
      bar.style.zoom=String(1/ratio);
      bar.style.transformOrigin='0 0';
      bar.style.width=(view.width*scale*ratio)+'px';
      bar.style.transform='translate3d('+(left*ratio)+'px,'+(top*ratio)+'px,0) scale('+(1/scale)+')';
    }
    function schedule(){
      if(!frame)frame=requestAnimationFrame(align);
    }
    align();
    view.addEventListener('resize',schedule,{passive:true});
    view.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',schedule,{passive:true});
    window.addEventListener('pageshow',schedule);
    return ()=>{
      view.removeEventListener('resize',schedule);
      view.removeEventListener('scroll',schedule);
      window.removeEventListener('resize',schedule);
      window.removeEventListener('pageshow',schedule);
      cancelAnimationFrame(frame);
    };
  }

  let popup=null;
  function read(meta,rows,{leave,download,scope=''}={}){
    const root=get('reader'), key=scope+meta.id;
    root.hidden=false;
    const head=make('header','','readhead'), tools=make('div','','readtools'),title=make('h2',meta.title);
    tools.id='wxw-lesson-tools';
    const pager=make('div','','pager'), list=make('section','','sentences'), msg=make('div','','reader-note');
    msg.hidden=true;msg.setAttribute('role','status');
    const player=make('audio'), stop=button('Tạm dừng',()=>player.paused?resume():player.pause()),all=button('Ẩn bản dịch',()=>{hidden=!hidden;all.textContent=hidden?'Hiện bản dịch':'Ẩn bản dịch';paint()});
    const speed=make('select');speed.setAttribute('aria-label','Tốc độ nghe');
    for(const x of [0.5,0.75,1,1.25,1.5,2])speed.add(new Option(x+'×',x,false,x===1));
    speed.value=state('speed')||'1';speed.onchange=()=>{player.playbackRate=+speed.value;state('speed',speed.value)};
    const search=make('input');search.type='search';search.placeholder='Tìm từ hoặc câu Hàn – Việt';search.setAttribute('aria-label',search.placeholder);
    const sync=window.study;
    const pageSize=40, progress=sync.position(meta.id);
    let current=Math.min(rows.length-1,Math.max(0,Number(progress?.index)||0)), start=Math.floor(current/pageSize)*pageSize;
    let hidden=false, onlyStars=false, active=-1, playing=-1, dead=false, playID=0;
    let stars=new Set(sync.starred(meta.id));
    const account=button('Đăng nhập',()=>{},'account');
    account.setAttribute('aria-haspopup','dialog');
    let index,searchFrame;
    const starred=button('★ Đã lưu',()=>{
      // Keep the learner near the sentence currently being read when the
      // saved-only filter is toggled. The old code always jumped to page 1.
      const anchor=current;
      onlyStars=!onlyStars;starred.setAttribute('aria-pressed',String(onlyStars));
      paint(false,anchor);
    });
    const hint=t=>{msg.textContent=t;msg.hidden=false};
    let chat;
    function mark(i){
      if(dead||!Number.isInteger(i))return;
      clearTimeout(timer);dirty=false;current=i;
      sync.mark(meta.id,i);
    }
    function openChat(text='',direct=false){
      msg.hidden=true;
      if(text && !state('chatNotice')){
        if(!confirm('Gửi lệnh của format đã chọn, câu và bản dịch nếu có (kể cả khi đang ẩn) tới ChatGPT của OpenAI? Liên kết có thể lưu trong lịch sử. Tiện ích WXW điền câu hỏi và bấm Gửi khi nội dung khớp. Nếu còn bản nháp, bạn có thể bấm Gửi. Bạn có thể đặt lại trong Cách học & quyền riêng tư.'))return;
        state('chatNotice',true);
      }
      const rootData=document.documentElement.dataset;
      if(text&&!direct&&rootData.wxwWebKeys&&(!rootData.wxwHybrid||formats.legacy()))direct=true;
      if(!direct&&!chat.dispatchEvent(new CustomEvent('wxw-open-chat',{detail:text,cancelable:true})))return;
      if(!text&&popup&&!popup.closed){try{popup.close()}catch{}popup=null;return}
      const url=new URL('https://chatgpt.com/');if(text)url.searchParams.set('q',text);
      // Mobile browsers do not reliably support desktop popup features. Open a normal tab,
      // then fall back to the current tab if the browser blocks it.
      const mobile=matchMedia('(max-width:740px)').matches||/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
      if(mobile){
        try{popup=window.open(url.href,'_blank');if(popup){popup.focus?.();return}}catch{popup=null}
        location.assign(url.href);return;
      }
      try{
        if(popup&&!popup.closed){if(text)popup.location.href=url.href;popup.focus();return}
      }catch{popup=null}
      popup=window.open('about:blank','_blank','popup,width=840,height=700,resizable=yes,scrollbars=yes');
      if(popup){popup.opener=null;popup.location.replace(url.href);return}
      hint('Cửa sổ bị chặn. ');
      const a=make('a','Mở ChatGPT ↗');a.target='_blank';a.rel='noreferrer noopener';a.href=url.href;msg.append(a);
    }
    function keys(e){
      if(!meta.chat||document.documentElement.dataset.wxwExtension==='1'||e.altKey||!e.ctrlKey||e.shiftKey||e.metaKey||e.repeat||e.isComposing)return;
      if(e.code==='Space'||e.key===' '||e.key==='Spacebar'){e.preventDefault();e.stopPropagation();openChat()}
    }
    window.addEventListener('keydown',keys,true);
    function exit(){
      saveIfNeeded();sync.flush();
      unpin();dead=true;playID++;player.pause();player.removeAttribute('src');player.load();
      window.removeEventListener('keydown',keys,true);window.removeEventListener('scroll',scroll);
      window.removeEventListener('pagehide',onHide);document.removeEventListener('visibilitychange',onHide);
      document.removeEventListener('wxw-study-update',update);clearTimeout(timer);
      root.replaceChildren();root.hidden=true;leave();
    }
    if(leave)tools.append(button('← Thư viện',exit));
    tools.append(title);
    if(download)tools.append(button('↓ Tải HTML',download));
    if(meta.chat){
      chat=button('ChatGPT',()=>openChat(),'primary');chat.id='wxw-chat-open';chat.dataset.wxwChat='1';chat.dataset.wxwPrompt='95';chat.append(make('kbd','Ctrl + Space'));
      chat.title='Ctrl + Space để hiện hoặc ẩn ChatGPT.';
      chat.addEventListener('wxw-chat-unavailable',e=>{
        if(!dead&&typeof e.detail==='string'&&navigator.userActivation.isActive)openChat(e.detail,true);
      });
      tools.append(chat);
      formats.mount(tools,chat,()=>account.click());
    }
    const filters=make('div','','filterbar');filters.append(search,all,starred);
    const control=make('div','','listen-tools');control.hidden=true;
    if(meta.audio){
      const toggle=button('Điều khiển nghe',()=>{control.hidden=!control.hidden;toggle.setAttribute('aria-expanded',String(!control.hidden))});
      filters.append(toggle);
    }
    stop.disabled=true;
    control.append(stop,button('Nghe lại',()=>{if(playing>=0)play(playing);else hint('Chọn câu có nút Nghe trước.')}),'Tốc độ ',speed);
    head.append(tools,filters,control,msg,pager);root.replaceChildren(head,list,player);
    const unpin=pinLessonBar(head);
    function resume(){player.playbackRate=+speed.value;player.play().catch(()=>{if(!dead)hint('Chưa phát được âm thanh của câu này.')})}
    async function play(i){
      const ticket=++playID;
      player.pause();playing=i;mark(i);msg.hidden=true;
      for(const r of list.querySelectorAll('.playing'))r.classList.remove('playing');
      get('line-'+i)?.classList.add('playing');
      const sound=rows[i][2];
      let url;
      try{url=typeof sound==='function'?await sound():sound}
      catch{if(ticket===playID&&!dead)hint('Chưa tải được âm thanh. Thử lại để nghe.');return}
      if(dead||ticket!==playID)return;
      if(typeof url!=='string'||!/^data:audio\/(wav|x-wav|mpeg|mp3|ogg|mp4|webm);base64,/.test(url))return hint('Âm thanh không hợp lệ.');
      player.src=url;stop.disabled=false;resume();
    }
    player.onpause=()=>stop.textContent='Tiếp tục';
    player.onplay=()=>stop.textContent='Tạm dừng';
    player.onended=()=>stop.textContent='Nghe lại';
    function article(i){
      const [ko,vi,audio,h,who]=rows[i];
      const a=make('article','','sentence'), body=make('div','','words'),side=make('div','','listen-wrap');
      a.id='line-'+i;a.dataset.index=i;
      if(playing===i)a.classList.add('playing');
      if(i===active)a.classList.add('asked');
      if(h)body.append(make('h3',h));
      const star=button(stars.has(i)?'★':'☆',()=>{
        if(stars.has(i))stars.delete(i);else stars.add(i);
        sync.star(meta.id,i,stars.has(i));star.textContent=stars.has(i)?'★':'☆';
        star.setAttribute('aria-pressed',String(stars.has(i)));if(onlyStars)paint();
      },'star');
      star.setAttribute('aria-label','Lưu câu '+(i+1));star.setAttribute('aria-pressed',String(stars.has(i)));
      const count=make('div','','line-index');count.append(make('small',String(i+1).padStart(2,'0')),star);
      if(who)body.append(make('small',who));
      const korean=make('p',ko,'korean');korean.lang='ko';body.append(korean);
      if(vi){
        const line=make('div','','vi'),meaning=make('span',vi);meaning.hidden=hidden;
        const toggle=button(hidden?'Hiện':'Ẩn',()=>{meaning.hidden=!meaning.hidden;toggle.textContent=meaning.hidden?'Hiện':'Ẩn'});
        line.append(toggle,meaning);body.append(line);
      }
      const listen=button(audio?'▶  Nghe':'Chưa có âm thanh',()=>play(i),'listen-button');
      if(audio)side.append(listen);
      if(meta.chat){
        const ask=button('Hỏi ChatGPT ↗',()=>{
          mark(i);get('line-'+active)?.classList.remove('asked');active=i;a.classList.add('asked');
          openChat(question(rows[i]));
        },'ask');
        ask.title='Hỏi theo format đang chọn ở đầu bài. Kèm bản dịch nếu có, kể cả khi đang ẩn.';side.append(ask);
      }
      a.append(count,body,side);return a;
    }
    function paint(reset=false,anchor=null){
      const q=fold(search.value.trim()), matches=[];
      if(q&&!index)index=rows.map(r=>fold([r[0],r[1],r[3],r[4]].join(' ')));
      for(let i=0;i<rows.length;i++)if((!q||index[i].includes(q))&&(!onlyStars||stars.has(i)))matches.push(i);
      if(anchor!==null&&matches.length){
        let pos=matches.indexOf(anchor);
        if(pos<0&&onlyStars){
          let distance=Infinity;
          for(let i=0;i<matches.length;i++){
            const next=Math.abs(matches[i]-anchor);
            if(next<distance){distance=next;pos=i}
          }
        }
        if(pos>=0)start=Math.floor(pos/pageSize)*pageSize;
      }
      if(start>=matches.length)start=0;
      const prev=button('←',()=>{start-=pageSize;paint(true)}),next=button('→',()=>{start+=pageSize;paint(true)});
      prev.title='Trang trước';next.title='Trang sau';prev.disabled=!start;next.disabled=start+pageSize>=matches.length;
      if(reset&&!q&&!onlyStars&&matches.length)mark(matches[start]);
      pager.replaceChildren(make('span',matches.length?(start+1)+'–'+Math.min(matches.length,start+pageSize)+' / '+matches.length.toLocaleString('vi')+' câu':'Không có câu phù hợp'),prev,next);
      pager.insertBefore(account,prev);sync.draw();
      list.replaceChildren(...matches.slice(start,start+pageSize).map(article));
      if(!matches.length)list.append(make('p',onlyStars?'Bấm ☆ để lưu một câu vào danh sách.':'Thử tìm bằng từ khác.','empty'));
      if(reset){ignoreScroll=true;window.scrollTo(0,0);requestAnimationFrame(()=>{ignoreScroll=false})}
    }
    search.oninput=()=>{
      cancelAnimationFrame(searchFrame);
      searchFrame=requestAnimationFrame(()=>{if(!dead){start=0;paint(true)}});
    };
    let timer,dirty=false,ignoreScroll=false;
    function savePosition(){
      dirty=false;
      if(dead||search.value||onlyStars)return;
      const top=head.getBoundingClientRect().bottom;
      let lo=0,hi=list.children.length;
      while(lo<hi){
        const mid=(lo+hi)>>1;
        if(list.children[mid].getBoundingClientRect().bottom>top+8)hi=mid;
        else lo=mid+1;
      }
      if(lo<list.children.length)mark(Number(list.children[lo].dataset.index));
    }
    function saveIfNeeded(){clearTimeout(timer);if(dirty)savePosition()}
    function onHide(e){if(e.type==='pagehide'||document.hidden){saveIfNeeded();sync.flush()}}
    function scroll(){
      if(ignoreScroll||document.hidden||dead||search.value||onlyStars)return;
      dirty=true;clearTimeout(timer);timer=setTimeout(savePosition,180);
    }
    function restore(){
      clearTimeout(timer);dirty=false;ignoreScroll=true;
      start=Math.floor(current/pageSize)*pageSize;paint();
      requestAnimationFrame(()=>{
        if(dead)return;
        const item=get('line-'+current);
        if(item)window.scrollBy(0,item.getBoundingClientRect().top-head.getBoundingClientRect().bottom-12);
        requestAnimationFrame(()=>{ignoreScroll=false});
      });
    }
    function update({detail}){
      if(dead||detail.id&&detail.id!==meta.id)return;
      const latest=sync.starred(meta.id);
      const changed=latest.length!==stars.size||latest.some(i=>!stars.has(i));
      if(changed)stars=new Set(latest);
      const next=sync.position(meta.id)?.index??0;
      if(detail.account){search.value='';onlyStars=false;starred.setAttribute('aria-pressed','false');current=next;restore();return}
      if(detail.move&&!dirty&&next!==current&&!onlyStars&&!search.value&&player.paused){
        current=next;restore();return;
      }
      if(!changed)return;
      if(onlyStars){paint();return}
      for(const a of list.querySelectorAll('.sentence')){
        const star=a.querySelector('.star'),on=stars.has(+a.dataset.index);
        if(star.getAttribute('aria-pressed')===String(on))continue;
        star.textContent=on?'★':'☆';star.setAttribute('aria-pressed',String(on));
      }
    }
    document.addEventListener('wxw-study-update',update);
    document.addEventListener('visibilitychange',onHide);
    window.addEventListener('scroll',scroll,{passive:true});window.addEventListener('pagehide',onHide);
    sync.opened(meta.id);restore();
  }
  window.WXW={formats,read,fold,state,make,button,loadCopy};
})();


