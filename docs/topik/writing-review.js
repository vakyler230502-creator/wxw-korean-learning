// Chỉ đối chiếu tại trình duyệt. Không gửi bài làm đi, không suy ra điểm thi.
const flat = s => s.normalize('NFC').toLowerCase().replace(/\s+/gu,'');
const tidy = s => flat(s).replace(/[.。!?]+$/u,'');
const row = (title, status, detail) => ({title, status, detail});
const clip = s => s.length > 155 ? s.slice(0,152)+'…' : s;
const stems = {
  51: [
    ['Ý định chuyển nhà','이사를',/하려고|할계획|할생각|하고싶|할예정/, 'Đọc sau 이사를. Cần một vị ngữ lịch sự diễn tả dự định chuyển nhà trong kỳ nghỉ. Đừng lặp lại 이사를.'],
    ['Câu hỏi gián tiếp','어느 … 잘 모르겠습니다',/지$/, 'Sau 어느 cần khu vực hoặc nơi chốn và một câu hỏi gián tiếp kết thúc bằng -지 trước 잘 모르겠습니다.']
  ],
  52: [
    ['Phủ định giới hạn','겨울에만 긴 잠을',/아니|않/, 'Chỉ phủ định ý “duy nhất vào mùa đông”. Câu tiếp theo nói ếch ở vùng nóng cũng có thể ngủ dài. Đừng phủ định toàn bộ hiện tượng ngủ đông.'],
    ['Giải thích nguyên nhân','왜냐하면 … 체온 조절을',/못.*때문/, 'Ếch không tự điều chỉnh được thân nhiệt. Ghép ý bất khả năng với kết cấu chỉ nguyên nhân sau 왜냐하면.']
  ]
};
function gaps(q,text){
  const clean = text.replace(/(?:[（(]?\s*(?:㉠|ㄱ|①|1[.)])\s*[）)]?\s*[:：]?)/u,'\n㉠')
                    .replace(/(?:[（(]?\s*(?:㉡|ㄴ|②|2[.)])\s*[）)]?\s*[:：]?)/u,'\n㉡').trim();
  const parts=clean.includes('㉡') ? clean.split('㉡') : clean.split(/\r?\n+|[\/;|]|,\s*/);
  const values=parts.map(x=>x.replace(/^㉠/,'').trim());
  const result=stems[q.n].map(([label,context,pattern,rule],i)=>{
    const slot='㉠㉡'[i];
    const examples=q.sample.split('\n')[i].replace(slot,'').trim().split(/\s*\/\s*/);
    const raw=values[i]||'', s=tidy(raw);
    const match=examples.some(x=>tidy(x)===s);
    const title=slot+' · '+label;
    if(!s)return row(title,'need','Chưa nhận diện được ô này. Viết mỗi ô một dòng theo thứ tự ㉠, ㉡. '+rule);
    if(match)return row(title,'ok','“'+clip(raw)+'” khớp một phương án mẫu sau khi bỏ khoảng trắng và dấu cuối. '+rule);
    let feedback=pattern.test(s) ? 'Có dấu hiệu đúng cấu trúc, cần đọc lại cả câu để kiểm tra nghĩa và đuôi câu.' : 'Cần kiểm tra lại cấu trúc.';
    if(q.n===51 && !i && s.startsWith('이사'))feedback='Bạn đã viết lại 이사 trong ô. Thử bỏ phần lặp rồi nối trực tiếp với 이사를.';
    if(q.n===51 && i && /습니다|어요|예요|이에요/.test(s))feedback='Bạn đã kết thúc câu trước 잘 모르겠습니다. Hãy chuyển ý hỏi sang dạng gián tiếp.';
    if(q.n===52 && !i && /자는것이다$|잔다$/.test(s))feedback='Cách điền này xác nhận chỉ ngủ dài vào mùa đông, trái với ví dụ về vùng nóng.';
    if(q.n===52 && i && /잘하|할수있/.test(s))feedback='Cách điền này gợi khả năng điều chỉnh thân nhiệt. Đọc lại 체온 조절을 못하는 ở câu cuối.';
    return row(title,'warn','“'+clip(raw)+'” khác mẫu ở vị trí '+context+'. '+feedback+' '+rule+' Có thể dùng “'+examples[0]+'”.');
  });
  if(parts.length>2)result.push(row('Cách tách hai ô','warn','Có hơn hai phần. Chỉ hai phần đầu được đối chiếu. Hãy dùng một dòng cho mỗi ô.'));
  return result;
}
function examplesFrom(text){
  return text.split(/(?<=[.!?。])\s*|\n+/u).map(s=>s.trim()).filter(Boolean);
}
function chart(text){
  const parts=examplesFrom(text);
  const normalize=s=>flat(s).replace(/[,\uFF0C](?=\d{3}\b)/g,'').replace(/400000/g,'40만').replace(/1000000/g,'100만')
    .replace(/[~∼～–—\-]/gu,'~').replace(/대(?:와|및|에서|부터|,|·|~)/gu,'~');
  const s=normalize(text);
  const findings=[];
  function pairs(title, labels, expected, explanation, extra){
    const chunks=s.split(labels).slice(1);
    const seen=[[],[]];
    for(let i=0;i<chunks.length;i+=2){
      const index=chunks[i].startsWith(title==='Tổng số'?'2013':'20')?0:1;
      const match=chunks[i+1].slice(0,44).match(title==='Tổng số'?/\d+(?:\.\d+)?만/:/\d+(?:\.\d+)?배/);
      if(match)seen[index].push(match[0]);
    }
    const mismatch=seen.some((vals,i)=>vals.some(x=>x!==expected[i]));
    const both=seen.every((vals,i)=>vals.includes(expected[i])) && !mismatch;
    const got=seen.map(vals=>vals.join(', ')||'chưa rõ').join(' / ');
    const ok=both && extra;
    findings.push(row(title,ok?'ok':mismatch?'warn':'need',
      (mismatch?'Cần rà lại số gắn với từng mốc hoặc nhóm. ':ok?'Đã thấy các cặp số theo thứ tự tương ứng. ':'Chưa ghép đủ dữ kiện theo mẫu. ')+
      'Nhận diện được '+got+'. '+explanation));
  }
  pairs('Tổng số',/(2013년?|2023년?)/,['40만','100만'],'Năm 2013 có 40만, năm 2023 có 100만. Số người tham gia đạt 2,5 lần mức cũ.'+(!/2\.5배/.test(s)?' Chưa thấy 2.5배.':''),/2\.5배/.test(s));
  pairs('Mức tăng theo tuổi',/(20~30대|40~50대)/,['4배','1.3배'],'20~30대 tăng lên gấp 4 lần, 40~50대 gấp 1,3 lần. Dùng 반면 để đối chiếu.',true);
  const check=(title,patterns,tip)=>{
    const line=parts.find(p=>patterns.every(re=>re.test(normalize(p))));
    findings.push(row(title,line?'seen':'need',line?'Đối chiếu ý này trong câu “'+clip(line)+'”. '+tip:'Chưa thấy hai vế trong cùng câu. '+tip));
  };
  check('Nguyên nhân thứ nhất',[/건강/,/달리기|러닝|조깅/],'Gắn sự quan tâm tới sức khỏe với việc chạy bộ trở nên phổ biến.');
  check('Nguyên nhân thứ hai',[/sns|소셜|사회관계망/,/모임|동호회|동아리/,/20~30대|젊/],'Nêu vai trò của các nhóm marathon trên mạng xã hội đối với người trẻ.');
  if(/^(제목|[<《〈「#])/u.test(text)) findings.push(row('Tiêu đề','warn','Đề 53 yêu cầu bỏ tiêu đề. Mở bài trực tiếp bằng đối tượng khảo sát.'));
  if(!/인주시/.test(s)||!/마라톤/.test(s))findings.push(row('Đối tượng','need','Chưa nhận diện đủ tên giải và địa điểm. Nêu rõ số người dự giải marathon tại Inju.'));
  if(/감소|줄어들|줄었다|하락/.test(s))findings.push(row('Chiều thay đổi','warn','Bạn dùng cách diễn đạt về sự giảm. Hãy kiểm tra chủ ngữ vì số người dự giải ở cả hai nhóm tuổi đều tăng.'));
  if(/250[%퍼].{0,8}증가/.test(s))findings.push(row('Mức tăng','warn','100만 bằng 250% của 40만, tương đương tăng thêm 150%. Có thể dùng 2.5배 để tránh nhầm.'));
  return findings;
}
function essay(q,text){
  const parts=examplesFrom(text);
  const copied=examplesFrom(q.source).filter(p=>flat(p).length>=14 && flat(text).includes(tidy(p)));
  const candidates=parts.filter(p=>!copied.some(c=>flat(p).includes(tidy(c))) && !/[?？]$/.test(p));
  const rows=[];
  if(copied.length) rows.push(row('Trùng câu với đề','warn','“'+clip(copied[0])+'” xuất hiện nguyên văn trong đề. Hãy diễn đạt lại bằng ý của bạn. Câu trùng được bỏ qua khi tìm luận điểm.'));
  const topic=candidates.some(p=>/직장|근무|동료|기업|업무|직원|회사|조직|팀원/.test(p)) && candidates.some(p=>/자율|자유|선택|스스로|재량|유연/.test(p));
  if(!topic)rows.push(row('Chủ đề','need','Chưa nhận diện rõ cả môi trường công việc và quyền tự chủ. Kiểm tra xem từng luận điểm có bám vào 직장과 개인의 자율성 hay không.'));
  const topics=[
    ['Lợi ích',/창의|능률|효율|생산성|균형|워라밸|만족|집중|동기|사기|유연|도움|향상|절약|몰입|활력/, 'Chọn một lợi ích và trình bày vì sao có quyền tự quyết lại tạo ra lợi ích đó.'],
    ['Vấn đề khi quá đề cao tự chủ',/갈등|마찰|혼란|충돌|불편|부작용|단절|이기|방해|무책임|불공평|어렵|어려|저하|소홀|지연|부재|피해|엇갈|차질|약화/, 'Miêu tả hệ quả cụ thể đối với tập thể, chẳng hạn khó phối hợp do lệch giờ.'],
    ['Giải pháp',/해야|하여야|필요가|필요하|마련|권장|제안|정해야|하도록|도입|바람직|것이좋|하면된다/, 'Nêu ai làm gì và giải pháp khắc phục đúng trở ngại nào.'],
    ['Lập luận và ví dụ',/예를들|가령|때문|결과|따라서|이로인해|덕분에|으면|지면|하면|되면|다보면|어져|높아져|기여|수있어/, 'Sau mỗi ý chính, thêm cơ chế hoặc ví dụ và kết quả.']
  ];
  const matches=[];
  for(const [title,re,tip] of topics){
    const hit=candidates.find(p=>flat(p).length>=12 && re.test(flat(p)) && topic);
    matches.push(hit);
    rows.push(row(title,hit?'seen':'need',(hit?'Câu cần đối chiếu “'+clip(hit)+'”. ':'Chưa tìm thấy cách diễn đạt quen thuộc. ')+tip));
  }
  const [,problem,solution]=matches;
  if(problem && !solution){
    const idea=/소통|협력|조율|시간|일정|연락/.test(problem)?
      'Thử giải thích cách một khung giờ làm việc chung giúp cả nhóm trao đổi. Có thể bắt đầu bằng “팀원들이 함께 일하는 시간을 정하면 …”.':
      'Thử nêu ai chịu trách nhiệm đặt quy tắc chung và kết quả mong đợi. Có thể bắt đầu bằng “이 문제를 줄이기 위해 회사는 …”.';
    rows.push(row('Nối vấn đề với giải pháp','warn',idea));
  }else if(solution && !problem){
    rows.push(row('Làm rõ lý do đề xuất','warn','Đọc lại “'+clip(solution)+'”. Trước ý này, hãy nêu trở ngại cụ thể do chỉ quan tâm quyền tự chủ cá nhân.'));
  }
  if(/(?:습니다|ㅂ니다|해요|예요|이에요)[.!]?(?:\s|$)/u.test(text))rows.push(row('Văn phong','warn','Có đuôi câu hội thoại hoặc kính ngữ. Kiểm tra tính nhất quán của văn viết dạng -다.'));
  return rows;
}
export function reviewWriting(q,raw){
  const text=String(raw||'').normalize('NFC').trim();
  if(!text)return [row('Chưa làm','need','Chưa có bài để đối chiếu. Bạn có thể xem yêu cầu và bài mẫu bên dưới.')];
  if(q.n<=52)return gaps(q,text);
  const [min,max]=q.n===53?[200,300]:[600,700];
  const size=Array.from(text.replace(/\r?\n/g,'')).length;
  const delta=size<min?'Còn thiếu ít nhất '+(min-size)+' ký tự.':size>max?'Dài hơn giới hạn '+(size-max)+' ký tự.':'Trong khoảng yêu cầu.';
  const rows=[row('Độ dài ước tính · '+size+' / '+min+'–'+max, size>=min&&size<=max?'ok':'warn',delta+' Tính cả khoảng trắng, bỏ xuống dòng.')];
  if(!/[가-힣]/u.test(text))return [...rows,row('Ngôn ngữ','need','Chưa thấy câu tiếng Hàn để đối chiếu.')];
  if(tidy(text)===tidy(q.sample)) rows.push(row('Trùng bài mẫu','warn','Bài làm trùng nội dung bài mẫu. Thử viết lại với cấu trúc và cách diễn đạt riêng.'));
  return [...rows,...(q.n===53?chart(text):essay(q,text))];
}
