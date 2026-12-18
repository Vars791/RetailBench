import fs from 'node:fs';
import {geoNaturalEarth1,geoPath} from 'd3-geo';
import{feature}from'topojson-client';
const read=p=>fs.readFileSync(p,'utf8');
fs.mkdirSync('web/lib',{recursive:true});
for(const f of ['sql-wasm.js','sql-wasm.wasm'])fs.copyFileSync('node_modules/sql.js/dist/'+f,'web/lib/'+f);
let licenses='';
for(let p of ['papaparse/papaparse.min.js','exceljs/dist/exceljs.min.js','jspdf/dist/jspdf.umd.min.js','jstat/dist/jstat.min.js','sql.js/dist/sql-asm.js','world-atlas/countries-110m.json','topojson-client','d3-geo']){
let dir='node_modules/'+p.split('/')[0]+'/';
if(p.endsWith('.js'))fs.copyFileSync('node_modules/'+p,'web/lib/'+p.split('/').pop());
let name=fs.readdirSync(dir).find(x=>/^license/i.test(x)); if(name)licenses+='\n\n'+p+'\n'+read(dir+name)}
fs.writeFileSync('web/licenses.txt',licenses);
const world=JSON.parse(read('node_modules/world-atlas/countries-110m.json'));
let features=feature(world,world.objects.countries).features.filter(x=>x.properties.name!=='Antarctica');
let draw=geoPath(geoNaturalEarth1().fitSize([960,455],{type:'FeatureCollection',features})).digits(1);
fs.writeFileSync('web/world.json',JSON.stringify(features.map(f=>[f.properties.name,draw(f)])));
