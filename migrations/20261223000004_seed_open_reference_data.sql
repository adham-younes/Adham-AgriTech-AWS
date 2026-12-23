-- =============================================================================
-- Migration 0004: Open Agricultural Reference Metadata (NO fake farm/sensor rows)
-- =============================================================================
-- Diverse crops relevant to Egypt, GCC, and North Africa.

insert into public.crop_types (code, name_en, name_ar, scientific_name, category, regions, typical_growing_days)
values
  ('wheat', 'Wheat', 'قمح', 'Triticum aestivum', 'cereal', array['EG','SA','MA','TN','DZ'], 150),
  ('rice', 'Rice', 'أرز', 'Oryza sativa', 'cereal', array['EG'], 135),
  ('barley', 'Barley', 'شعير', 'Hordeum vulgare', 'cereal', array['EG','SA','MA','TN','JO'], 130),
  ('maize', 'Maize', 'ذرة شامية', 'Zea mays', 'cereal', array['EG','SA','MA'], 110),
  ('cotton', 'Cotton', 'قطن', 'Gossypium barbadense', 'fiber', array['EG'], 180),
  ('sugarcane', 'Sugarcane', 'قصب السكر', 'Saccharum officinarum', 'other', array['EG'], 365),
  ('sugar_beet', 'Sugar Beet', 'بنجر السكر', 'Beta vulgaris', 'other', array['EG','MA'], 180),
  ('potato', 'Potato', 'بطاطس', 'Solanum tuberosum', 'vegetable', array['EG','SA','MA','TN'], 105),
  ('onion', 'Onion', 'بصل', 'Allium cepa', 'vegetable', array['EG','SA','MA'], 150),
  ('tomato', 'Tomato', 'طماطم', 'Solanum lycopersicum', 'vegetable', array['EG','SA','AE','MA','JO'], 110),
  ('citrus', 'Citrus', 'موالح', 'Citrus spp.', 'fruit', array['EG','MA','TN'], null),
  ('date_palm', 'Date Palm', 'نخيل التمر', 'Phoenix dactylifera', 'tree', array['EG','SA','AE','OM','KW','QA','BH','DZ','TN'], null),
  ('olive', 'Olive', 'زيتون', 'Olea europaea', 'tree', array['EG','TN','MA','DZ','JO'], null),
  ('mango', 'Mango', 'مانجو', 'Mangifera indica', 'fruit', array['EG','OM','YE'], null),
  ('grape', 'Grape', 'عنب', 'Vitis vinifera', 'fruit', array['EG','MA','TN'], null),
  ('fava_bean', 'Fava Bean', 'فول بلدي', 'Vicia faba', 'legume', array['EG','MA','TN'], 140),
  ('clover', 'Egyptian Clover (Berseem)', 'برسيم مصري', 'Trifolium alexandrinum', 'forage', array['EG'], 160),
  ('alfalfa', 'Alfalfa', 'برسيم حجازي', 'Medicago sativa', 'forage', array['EG','SA','AE'], null),
  ('sesame', 'Sesame', 'سمسم', 'Sesamum indicum', 'oilseed', array['EG','SD'], 100),
  ('strawberry', 'Strawberry', 'فراولة', 'Fragaria × ananassa', 'fruit', array['EG','MA'], 180)
on conflict (code) do nothing;

insert into public.data_sources (code, provider_name, source_type, license_type, base_url, spatial_resolution_m, temporal_revisit_days, attribution)
values
  ('sentinel-2-l2a', 'Copernicus Data Space (Sentinel-2 L2A)', 'satellite_optical', 'open', 'https://sh.dataspace.copernicus.eu', 10.0, 5.0, 'Contains modified Copernicus Sentinel data'),
  ('sentinel-1-grd', 'Copernicus Data Space (Sentinel-1 SAR)', 'satellite_sar', 'open', 'https://sh.dataspace.copernicus.eu', 10.0, 6.0, 'Contains modified Copernicus Sentinel data'),
  ('landsat-c2-l2', 'USGS / NASA Landsat Collection 2 L2', 'satellite_optical', 'open', 'https://earth-search.aws.element84.com/v1', 30.0, 16.0, 'USGS/NASA Landsat'),
  ('nasa-power', 'NASA POWER Agroclimatology', 'weather', 'open', 'https://power.larc.nasa.gov/api', 50000.0, 1.0, 'NASA Langley Research Center POWER Project'),
  ('open-meteo', 'Open-Meteo (ECMWF / ERA5-Land)', 'weather', 'open', 'https://api.open-meteo.com', 9000.0, 0.04, 'Weather data by Open-Meteo / Copernicus ERA5'),
  ('soilgrids-v2', 'ISRIC SoilGrids v2.0', 'soil', 'CC-BY-4.0', 'https://rest.isric.org/soilgrids/v2.0', 250.0, null, 'ISRIC - World Soil Information'),
  ('manual-scouting', 'Field Team Scouting Observation', 'manual_scouting', 'proprietary', null, null, null, 'Organization field observation')
on conflict (code) do nothing;
