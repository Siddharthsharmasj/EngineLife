import React, {useState} from 'react';
import {FaGithub} from 'react-icons/fa';
import assembly from './assembly.jpg';
import cutaway from './cutaway.jpg';
import data from './engines.json';
import './EngineLife.css';

const repository = 'https://github.com/Siddharthsharmasj/EngineLife';
const dataset = 'https://doi.org/10.5281/zenodo.15346912';
const tabs = ['Engine inspector','Fleet results','Method'];
const methods = ['Global','Adaptive'] as const;
type Method = typeof methods[number];
type Row = typeof data['101']['rows'][number];
const seeds = Object.keys(data) as (keyof typeof data)[];
const all = seeds.flatMap(s=>data[s].rows);
const fmt = (v:number) => v.toFixed(1);
const id = (n:number) => String(n).padStart(3,'0');
const covered = (r:Row,m:Method) => r[m][0]<=r.truth && r.truth<=r[m][1];
const avg = (rows:Row[], f:(r:Row)=>number) => rows.reduce((s,r)=>s+f(r),0)/rows.length;
function summary(rows:Row[],m:Method){
  const hits=rows.filter(r=>covered(r,m)).length;
  return {hits,coverage:hits/rows.length*100,width:avg(rows,r=>r[m][1]-r[m][0]),
    mae:avg(rows,r=>Math.abs(r.truth-r.pred)),
    loss:avg(rows,r=>r[m][1]-r[m][0]+20*Math.max(r[m][0]-r.truth,r.truth-r[m][1],0))};
}
function Rotor(){
  return <svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true">
    {Array.from({length:12},(_,i)=><path key={i} transform={'rotate('+i*30+' 20 20)'} d="M19 15Q13 10 15 1.9Q19 .6 23 1Q18.8 8 21.1 15Z" fill="currentColor"/>)}
    <circle cx="20" cy="20" r="3.5" fill="currentColor"/>
  </svg>
}
function Chevron({dir='down'}:{dir?:string}){
  return <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" style={{transform:'rotate('+(dir==='left'?90:dir==='right'?-90:0)+'deg)'}}><path d="m5 8 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
}
function Choice({names,value,change,label}:{names:readonly string[],value:string,change:(v:any)=>void,label:string}){
  return <div className="switch" role="group" aria-label={label}>{names.map(n=><button type="button" key={n} aria-pressed={value===n} onClick={()=>change(n)}>{n}</button>)}</div>
}
function within(r:Row,m:Method){
  return covered(r,m)?'Covered':'Missed';
}
function RangeChart({rows,m,index,pick}:{rows:Row[],m:Method,index:number,pick:(i:number)=>void}){
  const [hover,setHover]=useState<number|null>(null);
  const max=Math.ceil(Math.max(...rows.flatMap(r=>[r.truth,r[m][1]]))/50)*50;
  const fraction=(v:number)=>100*v/max+'%';
  const active=hover??index;
  const row=rows[active];
  return <>
    <div className="chartHead">
      <h3>Remaining life <span>(cycles)</span></h3>
      <div className="legend"><span><i className="stroke"/>90% interval</span><span><i className="dot"/>Predicted</span><span><i className="diamond"/>Actual</span><span><i className="cross"/>Miss</span></div>
    </div>
    <div className="plot" role="group" aria-label="Prediction intervals for 52 simulated engines, ordered by actual remaining life. Use the left and right arrow keys to inspect an engine." onMouseLeave={()=>setHover(null)}>
      {Array.from({length:max/50+1},(_,i)=><div className="gridline" key={i} style={{bottom:fraction(i*50)}}><span>{i*50}</span></div>)}
      <div className="columns">
      {rows.map((r,i)=><button key={r.id} type="button" aria-pressed={i===index} tabIndex={i===index?0:-1}
        aria-label={'Engine '+r.id+', actual '+r.truth+', predicted '+fmt(r.pred)+', interval '+fmt(r[m][0])+' to '+fmt(r[m][1])+' cycles, '+within(r,m)}
        className={'observation '+(i===active?'focused ':'')+(covered(r,m)?'':'miss')}
        onMouseEnter={()=>setHover(i)} onClick={()=>{pick(i);setHover(null)}} onKeyDown={e=>{
          const next=e.key==='ArrowLeft'?i-1:e.key==='ArrowRight'?i+1:e.key==='Home'?0:e.key==='End'?rows.length-1:-1;
          if(next>=0&&next<rows.length){e.preventDefault();setHover(null);pick(next);(e.currentTarget.parentElement?.children[next] as HTMLButtonElement)?.focus()}
        }}>
        <i className="extent" style={{bottom:fraction(r[m][0]),height:fraction(r[m][1]-r[m][0])}}/>
        <i className="dot" style={{bottom:fraction(r.pred)}}/>
        <i className={covered(r,m)?'diamond':'cross'} style={{bottom:fraction(r.truth)}}/>
      </button>)}
      </div>
      {[0,9,19,29,39,51].map(i=><span className="xlabel" key={i} style={{left:(i+.5)*100/52+'%'}}>{i+1}</span>)}
      {hover!==null&&<div className="bubble" aria-hidden="true" style={{left:'clamp(0px, calc('+((hover+.5)*100/52)+'% + '+(hover<26?'17px':'-231px')+'), 100% - 214px)'}}>
        <b>Engine {id(row.id)}</b><span>Actual {row.truth} cycles</span><span>Predicted {fmt(row.pred)}</span><span>{fmt(row[m][0])} – {fmt(row[m][1])}</span><b>{within(row,m)}</b>
      </div>}
    </div>
    <div className="axis">Engines ordered by actual remaining life</div>
  </>
}
const groups=['0–30','31–60','61–100','Over 100'];
const byGroup=groups.map((label,i)=>({label,rows:all.filter(r=>r.truth>[ -1,30,60,100][i]&&r.truth<=[30,60,100,Infinity][i])}));
const bySeed=seeds.map(s=>({label:'Split '+s,rows:data[s].rows}));
function Results(){
  const [mode,setMode]=useState('Life range');
  const [metric,setMetric]=useState('Coverage');
  const sets=mode==='Life range'?byGroup:bySeed;
  const g=summary(all,'Global'),a=summary(all,'Adaptive');
  const isCov=metric==='Coverage';
  const max=isCov?100:180;
  return <section>
    <div className="section-intro"><p className="eyebrow">Five controlled splits</p><h1>Fleet results</h1><p>Both methods used the same predictions, with a mean absolute error of 31.86 cycles. The intervals changed which outcomes they covered.</p></div>
    <div className="toolbar"><h2>Compare intervals</h2><Choice names={['Life range','Split']} value={mode} change={setMode} label="Group results by"/></div>
    <div className="card result">
      <div className="toolbar"><h3>{isCov?'Coverage by '+mode.toLowerCase():'Mean width in cycles'}</h3><Choice names={['Coverage','Width']} value={metric} change={setMetric} label="Comparison metric"/></div>
      <div className="key"><span>Global</span><span>Adaptive</span>{isCov&&<span>90% target</span>}</div>
      {sets.map(set=><div className="pair" key={set.label}>
        <div><b>{set.label}{mode==='Life range'?' cycles':''}</b><small>{set.rows.length} observations</small></div>
        <div>{methods.map(method=>{
          const res=summary(set.rows,method);
          const val=isCov?res.coverage:res.width;
          return <div className="barRow" key={method} aria-label={method+' '+(isCov?res.hits+' of '+set.rows.length+' covered':fmt(val)+' cycles')}>
            <span className="barTrack"><i style={{width:val/max*100+'%'}}/>{isCov&&<em/>}</span>
            <b>{val.toFixed(2)}{isCov?'%':''}</b></div>
        })}</div>
      </div>)}
      <p className="caption">{mode==='Life range'?'Groups use actual remaining life, which only becomes known after failure.':'Each split uses a different random assignment of engines and observation cycles.'} The five splits overlap, so the 260 observations can include the same engine more than once.</p>
    </div>
    <div className="prose">
      <h3>Two more hits overall, seven fewer at 31–60 cycles</h3>
      <p>Adaptive intervals covered {a.hits} of 260 observations ({a.coverage.toFixed(2)}%). Global intervals covered {g.hits} ({g.coverage.toFixed(2)}%). Both fell short of the 90% target. Mean width fell from {g.width.toFixed(2)} to {a.width.toFixed(2)} cycles.</p>
      <p>With 31–60 cycles left, the adaptive method covered 33 of 46 cases and the global method covered 40. Above 100 cycles, the adaptive method covered 102 of 110 compared with 94. The extra coverage came at different points in the engine’s life.</p>
      <h3>What does a miss cost?</h3>
      <p>For a 90% interval, one way to measure the trade-off adds 20 times the distance outside the interval to its width. A miss by five cycles adds 100 cycles of penalty. Mean interval loss fell from {g.loss.toFixed(2)} to {a.loss.toFixed(2)} cycles, a {(100*(1-a.loss/g.loss)).toFixed(2)}% reduction. This measure rewards narrow ranges and penalises large misses.</p>
    </div>
  </section>
}
function Method({seed,r}:{seed:keyof typeof data,r:Row}){
  const [level,levelSet]=useState(90);
  const pairs=data[seed].calibration;
  const rank=Math.ceil((pairs.length+1)*level/100);
  return <section className="method">
    <div className="section-intro"><p className="eyebrow">Behind the forecast</p><h1>How the intervals work</h1><p>From sensor readings to a range that should contain the remaining useful life of a comparable engine.</p></div>
    <div className="prose">
      <h3>What can one cycle tell us?</h3>
      <p>In NASA’s simulation, every training engine runs until failure. Its remaining useful life (RUL) at an observed cycle is the number of cycles until that failure. I wanted to see if a range that changes with predicted life could stay reliable while getting narrower on average.</p>
      <p>For each split, 156 engines provide the data to fit a model. Another 52 provide errors for calibration. The last 52 measure coverage. Each calibration and evaluation engine contributes one snapshot, sampled from observed test cutoff cycles before its simulated failure.</p>
      <h3>Predicting the remaining cycles</h3>
      <p>Polynomial Ridge fits weights to three operating settings, 21 sensor readings, their squares and pairwise products. A penalty of 0.01 discourages large weights. I standardised the 324 features using only fitting engines and set negative predictions to zero.</p>
      <h3>Using the errors to set a range</h3>
      <p>The probability assumption is that a new engine’s error and the calibration errors are exchangeable. In plain terms, the new error could occupy any rank among the others with equal chance if there are no ties. The global method ranks absolute errors. The adaptive method first divides each error by the prediction plus 10 cycles, then multiplies the chosen value by the same factor for the new engine.</p>
    </div>
    <div className="card demo">
      <h3>Try a different coverage target</h3>
      <p>Engine {id(r.id)} in split {seed} has a prediction of {fmt(r.pred)} cycles and an actual remaining life of {r.truth} cycles. The inspector uses 90%. This example recalculates both intervals from the saved calibration errors.</p>
      <label>Target <b>{level}%</b><input type="range" min="75" max="95" step="5" value={level} onChange={e=>levelSet(Number(e.target.value))}/></label>
      <div aria-live="polite">
        <p>Round 53 × {level}% up to choose error rank <b>{rank} of 52</b>, counting from smallest to largest.</p>
        {methods.map(method=>{
          const scale=(p:number)=>method==='Global'?1:p+10;
          const errors=pairs.map(([t,p])=>Math.abs(t-p)/scale(p)).sort((a,b)=>a-b);
          const radius=errors[rank-1]*scale(r.pred);
          return <div className="calrow" key={method}><b>{method}</b><span>{fmt(Math.max(0,r.pred-radius))} – {fmt(r.pred+radius)} cycles</span><b>{Math.abs(r.pred-r.truth)<=radius?'Covered':'Missed'}</b></div>
        })}
      </div>
    </div>
    <div className="prose"><h3>How far do these results generalise?</h3>
      <p>The 90% target applies across comparable observations. It gives no separate guarantee for each stage of life. A group with substantially lower coverage can look overconfident even when the overall coverage appears close to target.</p>
      <p>The final comparison used held-out engines within each split. Earlier experiments accessed official test labels, so there was no untouched locked test set. A fresh set of independent trajectories would help test whether the finding holds. These simulated results are for research only.</p>
      <h3>Sources and contributions</h3><p><a href={dataset}>NASA Ames C-MAPSS FD002</a> supplied the simulated observations. See the <a href={repository+'/tree/v1.0.0/experiments/controlled_conformal'}>experiment records</a>, the <a href="https://arxiv.org/abs/2107.07511">split conformal method</a> and <a href="https://doi.org/10.1198/016214506000001437">interval loss</a>.</p>
      <p>Siddharth Sharma selected the topic, ran experiments and published the code. ChatGPT assisted with modelling, debugging, analysis, writing and this interface. The two AI-generated engine illustrations show a generic turbofan. Neither is a reconstruction of a particular simulated engine.</p>
    </div>
  </section>
}
function Icon({name}:{name:string}){
  const paths: Record<string,string> = {
    assembly:'M12 2 2 7.5v10L12 23l10-5.5v-10L12 2Zm0 21V12.5M2 7.5l10 5 10-5M7 5l10 5',
    cutaway:'m2 7 10-5 10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5',
    expand:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
    close:'M5 5l14 14M5 19 19 5',
    check:'M4 13l5 5L20 6',
    source:'M5 19 19 5M7 5h12v12',
    graph:'M2 13h5l3-9 5 16 3-7h4',
    up:'M5 12l7-7 7 7M12 5v15',
    split:'M5 4h2c6 0 4 16 10 16h3M5 20h2c2 0 3-2 4-4m3-9c1-2 2-3 4-3h2m-3-3 3 3-3 3m0 10 3 3-3 3'
  };
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>
}
const components=[
  ['Fan','The fan draws air into the engine. Much of it flows around the core and provides thrust.'],
  ['Compressor','Successive blade rows raise the pressure of the air before it reaches the combustor.'],
  ['Turbine','Hot gases expand through the turbine. The rotating shafts drive the compressor and fan.']
];
function Plate(){
  const [view,setView]=useState('Assembly');
  const [part,setPart]=useState(-1);
  const [full,setFull]=useState(false);
  const expand=React.useRef<HTMLButtonElement>(null);
  const dialog=React.useRef<HTMLDialogElement>(null);
  const blueprint=view==='Cutaway';
  const illustration=<>
    <div className={'art'+(blueprint?' blueprint':'')}>
      <img src={blueprint?cutaway:assembly} alt={blueprint?'Illustrative cutaway of the turbofan core':'Illustrative silver turbofan assembly with exposed fan and turbine casing'}/>
      <svg className="leaders" viewBox="0 0 800 400" aria-hidden="true" overflow="visible">
        {(blueprint?[[170,151,101,65,28],[390,188,487,22,596],[556,240,618,354,713]]:[[205,134,114,34,28],[422,154,505,46,625],[634,213,704,323,793]]).map(([x,y,a,b,c],i)=>
          <g key={i} className={part===i?'lit':''}>
            <path className="halo" d={'M'+x+' '+y+' L'+a+' '+b+' H'+c}/>
            <path d={'M'+x+' '+y+' L'+a+' '+b+' H'+c}/>
            <circle cx={x} cy={y} r="9"/><circle cx={x} cy={y} r="5"/>
          </g>)}
      </svg>
      {components.map(([n],i)=><button key={n} className={'tag tag'+i} aria-pressed={part===i} onClick={()=>setPart(i===part?-1:i)}>{n}</button>)}
    </div>
    <div className="viewtools">
      <div className="views" role="group" aria-label="Engine illustration">
        {['Assembly','Cutaway'].map(n=><button key={n} aria-pressed={view===n} onClick={()=>setView(n)}><Icon name={n.toLowerCase()}/>{n}</button>)}
      </div>
      <button className="square" ref={full?undefined:expand} onClick={()=>{if(full){dialog.current?.close()}else{setFull(true);dialog.current?.showModal()}}} aria-label={full?'Close enlarged view':'Enlarge illustration'}><Icon name={full?'close':'expand'}/></button>
    </div>
    {part!==-1&&<aside className="partinfo" role="status"><div><b>{components[part][0]}</b> {components[part][1]}</div><button aria-label="Dismiss description" className="square" onClick={()=>setPart(-1)}><Icon name="close"/></button></aside>}
  </>;
  return <div className="plate">{!full&&illustration}
    <dialog ref={dialog} className="drawing" aria-label="Enlarged turbofan illustration" onClose={()=>{setFull(false);requestAnimationFrame(()=>expand.current?.focus())}}>{full&&illustration}</dialog>
  </div>
}
function Dial({value}:{value:number}){
  return <svg className="dial" viewBox="0 0 160 98" role="img" aria-label={'Predicted remaining life on a 0 to 300 cycle scale, '+fmt(value)}>
    {Array.from({length:51},(_,i)=><path key={i} d={'M9 77H'+(i%5===0?29:23)} transform={'rotate('+(i*3.6)+' 80 77)'} fill="none" stroke={i*6<=value?'#ed500c':'#d3d6d6'} strokeWidth="3.2"/>)}
    <g transform={'rotate('+value*.6+' 80 77)'}><path d="M33 77L80 73V81Z" fill="currentColor"/></g>
    <circle cx="80" cy="77" r="6" fill="currentColor"/><circle cx="80" cy="77" r="2" fill="white"/>
    <g fontSize="19" fill="#505657"><text x="9" y="96">0</text><text x="151" y="96" textAnchor="end">300</text></g>
  </svg>
}
function Forecast({r}:{r:Row}){
  const max=Math.ceil(Math.max(r.truth,r.Adaptive[1],r.Global[1])/40)*40;
  const pos=(n:number)=>100*n/max+'%';
  const error=r.pred-r.truth;
  return <aside className="forecast" aria-label="Engine prediction" aria-live="polite">
    <div className="heroVal"><div><h2>Predicted remaining life</h2>
      <div className="bigval">{fmt(r.pred)} <span>cycles</span></div></div><Dial value={r.pred}/></div>
    <dl className="pairValues"><div><dt>Actual life left</dt><dd>{r.truth} <span>cycles</span></dd></div>
      <div><dt>Prediction error</dt><dd>{error>0?'+':''}{fmt(error)} <span>cycles</span></dd></div>
    </dl>
    <div className="intervals">
      <h2>90% prediction intervals</h2>
      <div className="ticks">{Array.from({length:5},(_,i)=><span key={i}>{i*max/4}</span>)}</div>
      <div className="rails">
        {methods.map(m=><div className="rail" key={m}>
          <div className="railname"><b>{m}</b><span>{fmt(r[m][0])} – {fmt(r[m][1])}</span>
          <strong className={covered(r,m)?'hit':'fail'}><Icon name={covered(r,m)?'check':'close'}/>{within(r,m)}</strong></div>
          <div className="track"><div className="band" style={{left:pos(r[m][0]),width:pos(r[m][1]-r[m][0])}}/>
            <span className="obs" style={{left:pos(r.truth)}}/><i className="forecast-dot" style={{left:pos(r.pred)}}/></div>
        </div>)}
      </div>
      <div className="legend"><span><i className="forecast-dot"/>Predicted</span><span><i className="obs"/>Actual</span></div>
    </div>
  </aside>
}
export default function App(){
  const [tab,setTab]=useState(tabs[0]);
  const go=(t:string)=>{setTab(t);window.scrollTo(0,0)};
  const [m,setM]=useState<Method>('Global');
  const [seed,setSeed]=useState<keyof typeof data>('101');
  const [index,pick]=useState(()=>data['101'].rows.findIndex(r=>r.id===53));
  const rows=data[seed].rows;
  const r=rows[index],stats=summary(rows,m);
  const sorted=[...rows].sort((a,b)=>a.id-b.id);
  const step=(delta:number)=>pick(rows.indexOf(sorted[(sorted.indexOf(r)+delta+rows.length)%rows.length]));
  const control=(dir:string)=><button className="square" aria-label={dir==='left'?'Previous engine':'Next engine'} onClick={()=>step(dir==='left'?-1:1)}><Chevron dir={dir}/></button>;
  return <div className="el">
    <a className="skip" href="#main">Skip to content</a>
    <header><div className="head wrap">
      <button className="brand" onClick={()=>go(tabs[0])}><Rotor/>EngineLife</button>
      <nav aria-label="Research views">{tabs.map(t=><button key={t} aria-current={t===tab?'page':undefined} onClick={()=>go(t)}><span className="wide-name">{t}</span><span className="short-name">{t===tabs[0]?'Inspector':t===tabs[1]?'Results':t}</span></button>)}</nav>
      <a href={repository} className="source"><FaGithub size={21} aria-hidden="true"/>GitHub <Icon name="source"/></a>
    </div></header>
    <main id="main">
      {tab===tabs[0]?<>
        <div className="bench">
          <section className="assembly" aria-label="Turbofan inspector">
            <div className="selectors"><div><div className="context"><i/>NASA C-MAPSS <span>/</span> FD002</div>
              <div className="motorname"><h1><label className="dropdown"><select aria-label="Select engine" value={index} onChange={e=>pick(Number(e.target.value))}>{sorted.map(a=><option key={a.id} value={rows.indexOf(a)}>Engine {id(a.id)}</option>)}</select><Chevron/></label></h1>
                <div className="steppers">{control('left')}{control('right')}</div>
              </div></div>
              <div className="settings"><label className="dropdown"><Icon name="split"/><select aria-label="Evaluation split seed" value={seed} onChange={e=>{const key=e.target.value as keyof typeof data;setSeed(key);const j=data[key].rows.findIndex(x=>x.id===r.id);pick(j>=0?j:0)}}>{seeds.map(s=><option value={s} key={s}>Split {s}</option>)}</select><Chevron/></label>
              <span>Cycle {r.cycle}</span></div>
            </div>
            <Plate/>
          </section>
          <Forecast r={r}/>
        </div>
        <section className="fleet wrap" aria-label="Evaluation split">
          <div className="toolbar"><div><h2><Icon name="graph"/>Fleet intervals</h2>
          <p>Split {seed} <span> / </span> {stats.hits} of 52 covered ({stats.coverage.toFixed(2)}%) <span> / </span> {fmt(stats.width)} cycles mean width</p></div>
          <Choice names={methods} label="Fleet interval method" value={m} change={setM}/></div>
          <div className="chart"><RangeChart rows={rows} m={m} index={index} pick={pick}/></div>
          <div className="selectedline"><p>Engine {id(r.id)} · {m} interval {fmt(r[m][0])}–{fmt(r[m][1])} cycles · {within(r,m)}</p><button onClick={()=>window.scrollTo(0,0)}>Inspect engine <Icon name="up"/></button></div>
          <p className="caption">Select a line or use the arrow keys to inspect a simulated engine at its observation cycle. The illustrations show a generic turbofan.</p>
          <div className="finding"><h2>Can a narrower interval still cover 90% of outcomes?</h2><div><p>Across five splits, adaptive intervals cut mean width by 4.74 cycles. Both methods fell short of 90% coverage, and the adaptive method missed more often near failure.</p><button onClick={()=>go(tabs[1])}>Compare all five splits <Icon name="source"/></button></div></div>
        </section>
      </>:<div className="wrap content">{tab===tabs[1]?<Results/>:<Method seed={seed} r={r}/>}</div>}
    </main>
    <footer className="wrap"><span>Siddharth Sharma · Probability for AI</span><a href={dataset}>Simulated data · NASA C-MAPSS FD002</a><a href={repository+'/blob/main/docs/EngineLife_Research_Report.pdf'}>Research PDF</a><button onClick={()=>go('Method')}>Sources and AI use</button></footer>
  </div>
}
