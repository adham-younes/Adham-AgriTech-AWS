const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { execFileSync } = require('node:child_process');

function load(file, env, fetch) {
  const source = fs.readFileSync(path.join(__dirname, '../src/lib', file), 'utf8');
  const code = ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022}}).outputText;
  const module = {exports:{}};
  new Function('require','module','exports','process','fetch',code)(name => {
    if (name === './geoapify-atlas') return load('maps/geoapify-atlas.ts', env);
    assert.equal(name, 'server-only');
    return {};
  }, module,module.exports,{env},fetch);
  return module.exports;
}

const identity='https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token';
const catalog='https://sh.dataspace.copernicus.eu/catalog/v1/search';
const env={AGRITECH_CDSE_CLIENT_ID:'fixture-client', AGRITECH_CDSE_CLIENT_SECRET:'fixture-secret'};
const product='S2B_MSIL2A_20261125T082209_N0513_R121_T36RVN_20261125T122115';
const scene={id:'S2B_T36RVN_20261125T082214_L2A',properties:{datetime:'2026-11-25T08:33:22.395Z','s2:product_uri':product+'.SAFE'}};
const polygon={type:'Polygon',coordinates:[[[32.53,25.3],[32.535,25.3],[32.535,25.305],[32.53,25.3]]]};
const item={id:product,collection:'sentinel-2-l2a'};
const token=(v='fixture-token')=>Response.json({access_token:v,expires_in:600});
function service(settings, fetch) {return load('geospatial/cdse-catalog.ts',settings,fetch).corroborateCdseScenes;}

test('both Next build paths exclude private Mapbox values and preserve the server credential', () => {
  const publicToken = 'pk.' + Buffer.from('{"u":"fixture"}').toString('base64url') + '.fixture';
  const readBuildValues = [
    "import config from './next.config.mjs';",
    "const key = 'NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN';",
    "console.log(JSON.stringify([config.env[key], process.env[key], process.env.MAPBOX_SECRET_TOKEN]));",
  ].join('\n');
  for (const [configured, expected] of [['sk.fixture', ''], [publicToken, publicToken]]) {
    const output = execFileSync(process.execPath, ['--input-type=module', '-e', readBuildValues], {
      cwd: path.join(__dirname, '..'), encoding: 'utf8',
      env: { MAPBOX_BROWSER_DISPLAY_TOKEN: configured, NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN: 'sk.legacy', MAPBOX_SECRET_TOKEN: 'server-fixture' },
    });
    assert.deepEqual(JSON.parse(output), [expected, expected, 'server-fixture']);
  }
});
test('atlas tiles are absent without the new browser key, and safely encode the supplied provider key',()=>{
  const {geoapifyAtlasTiles}=load('maps/geoapify-atlas.ts',{NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN:'old',NEXT_PUBLIC_MAPTILER_KEY:'old'});
  assert.equal(geoapifyAtlasTiles(undefined),null);assert.equal(geoapifyAtlasTiles(' '),null);
  assert.equal(geoapifyAtlasTiles(' fixture&key '),'https://maps.geoapify.com/v1/tile/osm-bright-grey/{z}/{x}/{y}.png?apiKey=fixture%26key');
});
test('field maps open on licensed photographs, keep global coverage below regional aerial detail and expose optional streets', () => {
  const legacy = { NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN: 'legacy-unused', NEXT_PUBLIC_MAPTILER_KEY: 'legacy-unused',
    NEXT_PUBLIC_EOSDA_TILE_URL: 'https://invalid.test/old-provider' };
  for (const configured of [false, true]) {
    const publicEnv = configured ? { ...legacy, NEXT_PUBLIC_AGRITECH_GEOAPIFY_MAP_KEY: 'public-fixture' } : legacy;
    const { fieldBasemaps, fieldBasemapStyle } = load('maps/field-basemaps.ts', publicEnv);
    const style = fieldBasemapStyle();
    assert.deepEqual(fieldBasemaps.map(base => base.id), configured ? ['satellite', 'geoapify', 'osm'] : ['satellite', 'osm']);
    assert.deepEqual(style.layers.filter(layer => layer.layout.visibility === 'visible').map(layer => layer.id), ['satellite', 'annual-rgb', 'us-ortho']);
    assert.equal(style.layers.find(layer => layer.id === 'osm').layout.visibility, 'none');
    assert.match(style.sources['annual-rgb'].tiles[0], /2021-v2_tcc/);
    assert.equal(style.sources['annual-rgb'].maxzoom, 14);
    assert.equal(style.sources['us-ortho'].maxzoom, 16);
    assert.ok(style.sources['us-ortho'].bounds);
    assert.ok(fieldBasemaps.every(base => base.attribution && base.label.ar && base.label.en));
    assert.doesNotMatch(JSON.stringify(style), /legacy-unused|invalid\.test|mapbox|maptiler/i);
  }
});
test('configured public display token selects Mapbox Satellite and preserves the alternative photography', () => {
  const { fieldBasemaps, fieldBasemapStyle } = load('maps/field-basemaps.ts', {NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN:'pk.public.signature'});
  assert.equal(fieldBasemaps[0].id, 'mapbox');
  assert.match(fieldBasemaps[0].url, /api\.mapbox\.com\/v4\/mapbox\.satellite/);
  assert.equal(fieldBasemaps[1].id, 'satellite');
  assert.deepEqual(fieldBasemapStyle().layers.filter(layer => layer.layout.visibility === 'visible').map(layer => layer.id), ['mapbox']);
});
test('licensed photo requires an approved origin, a verified imagery style and attribution matching its view', async () => {
  const tile = 'https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  const source = {type:'raster', tiles:[tile], maxzoom:23};
  const style = {layers:[{type:'raster',source:'image'}], sources:{image:source}};
  const contributors = [{attribution:'Local & contributor', coverageAreas:[{bbox:[24,30,26,34],zoomMin:15,zoomMax:23,score:50}]}];
  let allow = true;
  const provider = load('maps/licensed-imagery.ts', {}, async (endpoint, options) => {
    assert.equal(options.referrerPolicy, 'origin');
    if (String(endpoint).startsWith('https://basemapstyles-api.arcgis.com/')) {
      assert.equal(new URL(endpoint).searchParams.get('token'), 'public fixture');
      return allow ? Response.json(style) : Response.json({error:{code:498}}, {status:401});
    }
    assert.equal(endpoint, 'https://static.arcgis.com/attribution/World_Imagery');
    return Response.json({contributors});
  });
  assert.equal(provider.canLoadDetail('https://adham-agritech.com','public fixture'), true);
  assert.equal(provider.canLoadDetail('https://preview.example','public fixture'), false);
  assert.equal(provider.canLoadDetail('https://adham-agritech.com',' '), false);
  const photo = await provider.authorizedPhoto('public fixture');
  assert.equal(photo.tiles.split('?')[0], tile);
  assert.equal(new URLSearchParams(photo.tiles.split('?')[1]).get('token'), 'public fixture');
  const view={getWest:()=>31,getEast:()=>33,getSouth:()=>24,getNorth:()=>25};
  assert.match(provider.photoCredit(photo,view,16), /Powered by.*Esri.*Local &amp; contributor/);
  assert.equal(provider.photoCredit(photo,view,13),null);
  assert.equal(provider.photoCredit(photo,{...view,getWest:()=>1,getEast:()=>2},16),null);
  const limited = {...photo,credits:[{attribution:'Regional photo',coverageAreas:[{bbox:[24,30,26,34],zoomMin:15,zoomMax:17,score:50}]}]};
  assert.equal(provider.creditedLevel(limited,view,18).nativeZoom,17);
  assert.match(provider.creditedLevel(limited,view,19).attribution,/Regional photo/);
  assert.equal(provider.creditedLevel(limited,view,16).nativeZoom,16);
  assert.equal(provider.creditedLevel(limited,view,14),null);
  assert.equal(provider.creditedLevel(limited,{...view,getWest:()=>1,getEast:()=>2},19),null);
  allow=false;await assert.rejects(provider.authorizedPhoto('public fixture'));
});

test('absent and partial project CDSE credentials do not send requests or use old Sentinel credentials',async()=>{
  const invalid=()=>{throw Error('unexpected network request');};
  const old={SENTINEL_HUB_CLIENT_ID:'old',SENTINEL_HUB_CLIENT_SECRET:'old'};
  assert.equal((await service(old,invalid)([scene],polygon,new AbortController().signal)).fallback,'not_configured');
  assert.equal((await service({...old,AGRITECH_CDSE_CLIENT_ID:'new'},invalid)([scene],polygon,new AbortController().signal)).fallback,'unavailable');
});
test('one OAuth refresh serves concurrent callers; polygon and UTC interval scope the catalog, full product identity is required',async()=>{
  let auth=0,searches=0;
  const confirm=service(env,async(url,init)=>{
    assert.equal(init.redirect,'error');assert.equal(init.cache,'no-store');
    if(url===identity){auth++;assert.equal(init.body.get('grant_type'),'client_credentials');assert.equal(init.body.get('client_secret'),'fixture-secret');return token();}
    assert.equal(url,catalog);assert.equal(init.headers.authorization,'Bearer fixture-token');searches++;
    const body=JSON.parse(init.body);assert.deepEqual(body.intersects,polygon);assert.deepEqual(body.collections,['sentinel-2-l2a']);assert.match(body.datetime,/Z\/.*Z$/);
    return Response.json({features:[{...item,id:product.replace('N0513','N0500')},{...item,collection:'wrong'},item]});
  });
  const results=await Promise.all([1,2].map(()=>confirm([scene],polygon,new AbortController().signal)));
  for (const r of results){assert.equal(r.matches.size,1);assert.deepEqual(r.matches.get(scene.id),{status:'matched',provider:'Copernicus Data Space Ecosystem',collection:'sentinel-2-l2a',product,catalogItem:product});}
  assert.equal(auth,1);assert.equal(searches,2);
});
test('incompatible product, collection, or conflicting canonical asset names never confirm a match',async()=>{
  const confirm=service(env,async url=>url===identity?token():Response.json({features:[
    {...item,id:product.replace('R121','R122')},{...item,collection:'sentinel-1-grd'},
    {...item,assets:{data:{href:'s3://fixture/'+product.replace('T36RVN','T36RVM')+'.SAFE/'}}},
  ]}));
  const r=await confirm([scene],polygon,new AbortController().signal);assert.equal(r.fallback,'unmatched');assert.equal(r.matches.size,0);
});
test('confirmed products on the next catalog page and expired OAuth tokens are handled',async()=>{
  let logins=0,searches=0;
  const confirm=service(env,async(url,opts)=>{
    if(url===identity)return token('fixture-'+(++logins));
    if(++searches===1)return new Response(null,{status:401});
    if(searches===2)return Response.json({features:[],context:{next:100}});
    assert.equal(opts.headers.authorization,'Bearer fixture-2');assert.equal(JSON.parse(opts.body).next,100);
    return Response.json({features:[{id:'Tile-provider-item',collection:'sentinel-2-l2a',assets:{data:{href:'s3://fixture/'+product+'.SAFE/'}}}]});
  });
  const r=await confirm([scene],polygon,new AbortController().signal);
  assert.equal(r.matches.get(scene.id).catalogItem,'Tile-provider-item');assert.equal(logins,2);assert.equal(searches,3);
});
test('provider failures yield unavailable and canceled field requests remain canceled',async()=>{
  const confirm=service(env,async()=>new Response(null,{status:503}));
  const r=await confirm([scene],polygon,new AbortController().signal);
  assert.equal(r.fallback,'unavailable');assert.equal(r.matches.size,0);
  await assert.rejects(confirm([scene],polygon,AbortSignal.abort()));
});
