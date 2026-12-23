-- =============================================================================
-- Migration 20261223000006: Seed open agricultural reference knowledge
-- =============================================================================
-- Reference-only data used by the crop knowledge, disease risk, agricultural
-- knowledge and model registry APIs. No farm, field, user or sensor rows are
-- created here. Every block is idempotent and only seeds an empty table.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Crop categories
-- -----------------------------------------------------------------------------
insert into public.crop_categories (name_en, name_ar)
select v.name_en, v.name_ar
from (values
  ('Cereals', 'محاصيل حقلية'),
  ('Vegetables', 'خضروات'),
  ('Fruits', 'فواكه'),
  ('Legumes', 'بقوليات'),
  ('Forage', 'أعلاف'),
  ('Trees', 'أشجار'),
  ('Fiber', 'ألياف'),
  ('Oilseeds', 'محاصيل زيتية')
) as v(name_en, name_ar)
where not exists (select 1 from public.crop_categories);

-- -----------------------------------------------------------------------------
-- Crops (Egypt / GCC / North Africa reference set)
-- -----------------------------------------------------------------------------
insert into public.crops (
  name_en, name_ar, category_id, water_requirement_en, water_requirement_ar,
  soil_type_en, soil_type_ar, ph_min, ph_max, ec_min, ec_max,
  salt_sensitivity_en, salt_sensitivity_ar, optimal_temp_min_c, optimal_temp_max_c,
  suitable_regions_en, suitable_regions_ar, days_to_emergence, days_to_flowering, days_to_maturity
)
select
  v.name_en, v.name_ar, c.id, v.water_en, v.water_ar, v.soil_en, v.soil_ar,
  v.ph_min, v.ph_max, v.ec_min, v.ec_max, v.salt_en, v.salt_ar,
  v.temp_min, v.temp_max, v.regions_en, v.regions_ar,
  v.days_emergence, v.days_flowering, v.days_maturity
from (values
  ('Tomato', 'طماطم', 'Vegetables', 'High, regular irrigation', 'ري غزير ومنتظم', 'Loam to sandy loam', 'تربة طميية إلى طميية رملية', 6.0, 6.8, 1.0, 2.5, 'Moderate', 'متوسطة', 18.0, 30.0, 'Egypt, Saudi Arabia, UAE, Morocco, Jordan', 'مصر، السعودية، الإمارات، المغرب، الأردن', 7, 45, 110),
  ('Wheat', 'قمح', 'Cereals', 'Moderate', 'ري معتدل', 'Loam to clay loam', 'تربة طميية إلى طميية طينية', 6.0, 7.5, 2.0, 6.0, 'Moderate', 'متوسطة', 12.0, 25.0, 'Egypt, Saudi Arabia, Morocco, Tunisia, Algeria', 'مصر، السعودية، المغرب، تونس، الجزائر', 7, 95, 150),
  ('Maize', 'ذرة شامية', 'Cereals', 'High during tasseling and grain fill', 'ري غزير خلال التزهير وامتلاء الحبوب', 'Loam to silt loam', 'تربة طميية إلى طميية غرينية', 5.8, 7.2, 0.8, 2.5, 'Moderate', 'متوسطة', 18.0, 32.0, 'Egypt, Saudi Arabia, Morocco', 'مصر، السعودية، المغرب', 6, 55, 110),
  ('Potato', 'بطاطس', 'Vegetables', 'High, frequent light irrigation', 'ري غزير ومتكرر', 'Sandy loam', 'تربة طميية رملية', 5.0, 6.5, 0.8, 2.0, 'Sensitive', 'حساسة', 15.0, 24.0, 'Egypt, Saudi Arabia, Morocco, Tunisia', 'مصر، السعودية، المغرب، تونس', 10, 35, 105),
  ('Onion', 'بصل', 'Vegetables', 'Moderate', 'ري معتدل', 'Sandy loam to loam', 'تربة طميية رملية إلى طميية', 6.0, 7.5, 1.0, 2.5, 'Moderate', 'متوسطة', 13.0, 28.0, 'Egypt, Saudi Arabia, Morocco', 'مصر، السعودية، المغرب', 8, 60, 150),
  ('Citrus', 'موالح', 'Fruits', 'High, deep irrigation', 'ري غزير وعميق', 'Sandy loam to loam', 'تربة طميية رملية إلى طميية', 5.5, 7.0, 1.0, 3.0, 'Moderate', 'متوسطة', 18.0, 32.0, 'Egypt, Morocco, Tunisia', 'مصر، المغرب، تونس', 21, 90, 365),
  ('Date Palm', 'نخيل التمر', 'Trees', 'Low to moderate, tolerant of dry conditions', 'ري قليل إلى معتدل، يتحمل الجفاف', 'Sandy to loam', 'تربة رملية إلى طميية', 6.5, 8.5, 4.0, 12.0, 'Tolerant', 'متحملة', 26.0, 45.0, 'Egypt, Saudi Arabia, UAE, Oman, Kuwait, Qatar, Bahrain, Algeria, Tunisia', 'مصر، السعودية، الإمارات، عمان، الكويت، قطر، البحرين، الجزائر، تونس', 30, 180, 365),
  ('Olive', 'زيتون', 'Trees', 'Low, drought tolerant once established', 'ري قليل، تتحمل الجفاف', 'Sandy to loam', 'تربة رملية إلى طميية', 6.5, 8.0, 2.0, 6.0, 'Moderate', 'متوسطة', 15.0, 35.0, 'Egypt, Tunisia, Morocco, Algeria, Jordan', 'مصر، تونس، المغرب، الجزائر، الأردن', 30, 240, 365),
  ('Cotton', 'قطن', 'Fiber', 'Moderate', 'ري معتدل', 'Clay loam to loam', 'تربة طميية طينية إلى طميية', 6.0, 8.0, 2.0, 6.0, 'Moderate', 'متوسطة', 20.0, 35.0, 'Egypt', 'مصر', 10, 60, 180),
  ('Rice', 'أرز', 'Cereals', 'Very high, flooded paddy', 'ري غزير جداً بطريقة الغمر', 'Clay to clay loam', 'تربة طينية إلى طميية طينية', 5.5, 6.8, 1.0, 3.0, 'Sensitive', 'حساسة', 20.0, 32.0, 'Egypt', 'مصر', 10, 70, 135),
  ('Barley', 'شعير', 'Cereals', 'Low to moderate', 'ري قليل إلى معتدل', 'Sandy to clay loam', 'تربة رملية إلى طميية طينية', 6.0, 8.0, 2.0, 7.0, 'Tolerant', 'متحملة', 10.0, 24.0, 'Egypt, Saudi Arabia, Morocco, Tunisia, Jordan', 'مصر، السعودية، المغرب، تونس، الأردن', 7, 85, 130),
  ('Cucumber', 'خيار', 'Vegetables', 'High, regular irrigation', 'ري غزير ومنتظم', 'Sandy loam to loam', 'تربة طميية رملية إلى طميية', 6.0, 7.0, 1.0, 2.2, 'Moderate', 'متوسطة', 18.0, 30.0, 'Egypt, Saudi Arabia, UAE', 'مصر، السعودية، الإمارات', 5, 35, 65),
  ('Pepper', 'فلفل', 'Vegetables', 'Moderate, consistent moisture', 'ري معتدل ورطوبة منتظمة', 'Loam to sandy loam', 'تربة طميية إلى طميية رملية', 6.0, 6.8, 0.8, 2.0, 'Sensitive', 'حساسة', 20.0, 30.0, 'Egypt, Saudi Arabia, Jordan', 'مصر، السعودية، الأردن', 8, 50, 120),
  ('Eggplant', 'باذنجان', 'Vegetables', 'High', 'ري غزير', 'Loam', 'تربة طميية', 5.8, 7.0, 1.0, 2.5, 'Moderate', 'متوسطة', 20.0, 30.0, 'Egypt, Saudi Arabia', 'مصر، السعودية', 8, 55, 120),
  ('Strawberry', 'فراولة', 'Fruits', 'High, frequent drip irrigation', 'ري غزير بالتنقيط', 'Sandy loam', 'تربة طميية رملية', 5.5, 6.8, 0.7, 1.8, 'Sensitive', 'حساسة', 10.0, 24.0, 'Egypt, Morocco', 'مصر، المغرب', 14, 65, 180),
  ('Mango', 'مانجو', 'Fruits', 'Moderate', 'ري معتدل', 'Sandy loam', 'تربة طميية رملية', 5.5, 7.5, 1.0, 3.0, 'Moderate', 'متوسطة', 22.0, 38.0, 'Egypt, Oman', 'مصر، عمان', 30, 200, 365),
  ('Grape', 'عنب', 'Fruits', 'Moderate', 'ري معتدل', 'Sandy loam to loam', 'تربة طميية رملية إلى طميية', 6.0, 7.5, 1.2, 3.0, 'Moderate', 'متوسطة', 16.0, 32.0, 'Egypt, Morocco, Tunisia', 'مصر، المغرب، تونس', 14, 90, 190),
  ('Fava Bean', 'فول بلدي', 'Legumes', 'Moderate', 'ري معتدل', 'Clay loam to loam', 'تربة طميية طينية إلى طميية', 6.0, 7.5, 1.0, 3.0, 'Moderate', 'متوسطة', 10.0, 22.0, 'Egypt, Morocco, Tunisia', 'مصر، المغرب، تونس', 7, 80, 140),
  ('Alfalfa', 'برسيم حجازي', 'Forage', 'High', 'ري غزير', 'Loam to clay loam', 'تربة طميية إلى طميية طينية', 6.5, 8.0, 2.0, 6.0, 'Moderate', 'متوسطة', 15.0, 30.0, 'Egypt, Saudi Arabia, UAE', 'مصر، السعودية، الإمارات', 7, 50, 60),
  ('Sesame', 'سمسم', 'Oilseeds', 'Low to moderate', 'ري قليل إلى معتدل', 'Sandy loam', 'تربة طميية رملية', 5.5, 7.5, 1.0, 3.0, 'Sensitive', 'حساسة', 23.0, 35.0, 'Egypt, Sudan', 'مصر، السودان', 7, 40, 100),
  ('Sugar Beet', 'بنجر السكر', 'Vegetables', 'High', 'ري غزير', 'Loam to clay loam', 'تربة طميية إلى طميية طينية', 6.5, 8.0, 2.0, 6.0, 'Moderate', 'متوسطة', 15.0, 25.0, 'Egypt, Morocco', 'مصر، المغرب', 10, 90, 180),
  ('Egyptian Clover (Berseem)', 'برسيم مصري', 'Forage', 'High', 'ري غزير', 'Clay loam to loam', 'تربة طميية طينية إلى طميية', 6.5, 8.0, 1.5, 4.0, 'Moderate', 'متوسطة', 10.0, 22.0, 'Egypt', 'مصر', 5, 55, 160)
) as v(
  name_en, name_ar, category, water_en, water_ar, soil_en, soil_ar,
  ph_min, ph_max, ec_min, ec_max, salt_en, salt_ar, temp_min, temp_max,
  regions_en, regions_ar, days_emergence, days_flowering, days_maturity
)
left join public.crop_categories c on c.name_en = v.category
where not exists (select 1 from public.crops);

-- -----------------------------------------------------------------------------
-- Growth stages with NDVI and soil moisture reference ranges
-- -----------------------------------------------------------------------------
insert into public.growth_stages (
  crop_id, stage_name_en, stage_name_ar, ndvi_min, ndvi_max, ndvi_optimal,
  soil_moisture_min, soil_moisture_max, soil_moisture_optimal,
  temp_min_c, temp_max_c, temp_optimal_c, ph_min, ph_max, ec_max
)
select
  c.id, v.stage_en, v.stage_ar, v.ndvi_min, v.ndvi_max, v.ndvi_optimal,
  v.sm_min, v.sm_max, v.sm_optimal, v.t_min, v.t_max, v.t_optimal,
  v.ph_min, v.ph_max, v.ec_max
from (values
  ('Tomato', 'Seedling', 'بادرات', 0.15, 0.35, 0.25, 20.0, 35.0, 28.0, 15.0, 28.0, 22.0, 6.0, 6.8, 2.0),
  ('Tomato', 'Vegetative', 'نمو خضري', 0.40, 0.65, 0.55, 22.0, 38.0, 30.0, 16.0, 30.0, 24.0, 6.0, 6.8, 2.2),
  ('Tomato', 'Flowering', 'إزهار', 0.55, 0.75, 0.65, 25.0, 40.0, 32.0, 18.0, 30.0, 24.0, 6.0, 6.8, 2.2),
  ('Tomato', 'Fruiting', 'إثمار', 0.50, 0.75, 0.62, 22.0, 38.0, 30.0, 18.0, 30.0, 24.0, 6.0, 6.8, 2.2),
  ('Wheat', 'Seedling', 'بادرات', 0.15, 0.35, 0.25, 18.0, 32.0, 25.0, 8.0, 22.0, 16.0, 6.0, 7.5, 4.0),
  ('Wheat', 'Tillering', 'تفريع', 0.35, 0.60, 0.48, 20.0, 35.0, 28.0, 8.0, 24.0, 16.0, 6.0, 7.5, 4.5),
  ('Wheat', 'Heading', 'طرد السنابل', 0.55, 0.80, 0.68, 22.0, 38.0, 30.0, 12.0, 26.0, 18.0, 6.0, 7.5, 4.5),
  ('Wheat', 'Grain filling', 'امتلاء الحبوب', 0.45, 0.75, 0.60, 18.0, 32.0, 25.0, 14.0, 28.0, 20.0, 6.0, 7.5, 4.5),
  ('Maize', 'Emergence', 'إنبات', 0.15, 0.35, 0.25, 20.0, 35.0, 28.0, 15.0, 30.0, 24.0, 5.8, 7.2, 2.0),
  ('Maize', 'Vegetative', 'نمو خضري', 0.40, 0.70, 0.58, 22.0, 40.0, 32.0, 18.0, 32.0, 26.0, 5.8, 7.2, 2.2),
  ('Maize', 'Tasseling', 'تزهير', 0.60, 0.85, 0.72, 25.0, 42.0, 34.0, 20.0, 34.0, 27.0, 5.8, 7.2, 2.2),
  ('Maize', 'Grain filling', 'امتلاء الحبوب', 0.55, 0.80, 0.68, 22.0, 40.0, 32.0, 20.0, 34.0, 27.0, 5.8, 7.2, 2.2),
  ('Potato', 'Emergence', 'إنبات', 0.10, 0.25, 0.18, 18.0, 30.0, 25.0, 12.0, 22.0, 18.0, 5.0, 6.5, 1.8),
  ('Potato', 'Tuber initiation', 'بداية تكوين الدرنات', 0.35, 0.60, 0.48, 20.0, 32.0, 26.0, 14.0, 24.0, 19.0, 5.0, 6.5, 1.8),
  ('Potato', 'Tuber bulking', 'امتلاء الدرنات', 0.50, 0.80, 0.65, 22.0, 35.0, 28.0, 15.0, 24.0, 19.0, 5.0, 6.5, 1.8),
  ('Potato', 'Maturation', 'نضج', 0.25, 0.55, 0.40, 15.0, 28.0, 22.0, 12.0, 24.0, 18.0, 5.0, 6.5, 1.8),
  ('Citrus', 'Flush', 'نمو الأفرع', 0.30, 0.55, 0.45, 20.0, 35.0, 28.0, 16.0, 32.0, 25.0, 5.5, 7.0, 2.5),
  ('Citrus', 'Flowering', 'إزهار', 0.45, 0.70, 0.58, 22.0, 36.0, 30.0, 18.0, 32.0, 25.0, 5.5, 7.0, 2.5),
  ('Citrus', 'Fruit set', 'عقد الثمار', 0.50, 0.75, 0.62, 22.0, 38.0, 30.0, 18.0, 34.0, 26.0, 5.5, 7.0, 2.5),
  ('Citrus', 'Fruit growth', 'نمو الثمار', 0.50, 0.80, 0.65, 22.0, 38.0, 30.0, 18.0, 34.0, 26.0, 5.5, 7.0, 2.8),
  ('Date Palm', 'Spathe', 'طلوع الطلع', 0.20, 0.45, 0.32, 12.0, 25.0, 18.0, 22.0, 42.0, 32.0, 6.5, 8.5, 8.0),
  ('Date Palm', 'Pollination', 'تلقيح', 0.25, 0.50, 0.38, 12.0, 25.0, 18.0, 24.0, 44.0, 34.0, 6.5, 8.5, 8.0),
  ('Date Palm', 'Fruit development', 'نمو الثمار', 0.35, 0.65, 0.50, 14.0, 28.0, 20.0, 26.0, 45.0, 35.0, 6.5, 8.5, 8.5),
  ('Date Palm', 'Ripening', 'نضج', 0.25, 0.50, 0.38, 10.0, 22.0, 16.0, 24.0, 45.0, 34.0, 6.5, 8.5, 9.0),
  ('Onion', 'Seedling', 'بادرات', 0.15, 0.35, 0.25, 18.0, 32.0, 25.0, 10.0, 24.0, 17.0, 6.0, 7.5, 2.0),
  ('Onion', 'Bulb initiation', 'بداية تكوين الأبصال', 0.35, 0.65, 0.50, 20.0, 35.0, 27.0, 13.0, 28.0, 21.0, 6.0, 7.5, 2.2),
  ('Onion', 'Bulb bulking', 'امتلاء الأبصال', 0.40, 0.70, 0.55, 20.0, 34.0, 26.0, 14.0, 28.0, 22.0, 6.0, 7.5, 2.2),
  ('Onion', 'Maturation', 'نضج', 0.15, 0.40, 0.28, 12.0, 25.0, 18.0, 14.0, 28.0, 22.0, 6.0, 7.5, 2.2),
  ('Cotton', 'Seedling', 'بادرات', 0.12, 0.30, 0.22, 18.0, 32.0, 25.0, 18.0, 32.0, 25.0, 6.0, 8.0, 5.0),
  ('Cotton', 'Squaring', 'تكوين البراعم', 0.35, 0.60, 0.48, 20.0, 35.0, 28.0, 20.0, 35.0, 27.0, 6.0, 8.0, 5.0),
  ('Cotton', 'Flowering', 'إزهار', 0.55, 0.80, 0.68, 22.0, 38.0, 30.0, 22.0, 36.0, 28.0, 6.0, 8.0, 5.0),
  ('Cotton', 'Boll opening', 'تفتح اللوز', 0.35, 0.65, 0.50, 16.0, 30.0, 24.0, 22.0, 36.0, 28.0, 6.0, 8.0, 5.0)
) as v(
  crop_en, stage_en, stage_ar, ndvi_min, ndvi_max, ndvi_optimal,
  sm_min, sm_max, sm_optimal, t_min, t_max, t_optimal, ph_min, ph_max, ec_max
)
join public.crops c on c.name_en = v.crop_en
where not exists (select 1 from public.growth_stages);

-- -----------------------------------------------------------------------------
-- Pests and diseases
-- -----------------------------------------------------------------------------
insert into public.disease_pests (name_en, name_ar, type_en, type_ar, conditions_en, conditions_ar, severity_en, severity_ar)
select v.name_en, v.name_ar, v.type_en, v.type_ar, v.conditions_en, v.conditions_ar, v.severity_en, v.severity_ar
from (values
  ('Late Blight', 'اللفحة المتأخرة', 'Fungal disease', 'مرض فطري', 'Cool, humid weather with prolonged leaf wetness', 'طقس بارد ورطب مع بقاء الأوراق مبللة لفترة طويلة', 'High', 'عالية'),
  ('Early Blight', 'اللفحة المبكرة', 'Fungal disease', 'مرض فطري', 'Warm humid conditions and stressed plants', 'طقس دافئ ورطب مع إجهاد النبات', 'Medium', 'متوسطة'),
  ('Powdery Mildew', 'البياض الدقيقي', 'Fungal disease', 'مرض فطري', 'Moderate temperatures, high humidity and poor airflow', 'درجات حرارة معتدلة ورطوبة عالية وضعف التهوية', 'Medium', 'متوسطة'),
  ('Downy Mildew', 'البياض الزغبي', 'Oomycete disease', 'مرض فطري زائف', 'Cool wet nights and high relative humidity', 'ليالٍ باردة ورطبة ورطوبة نسبية مرتفعة', 'High', 'عالية'),
  ('Fusarium Wilt', 'الذبول الفيوزاريومي', 'Fungal disease', 'مرض فطري', 'Warm soils, repeated cropping and poor drainage', 'تربة دافئة وتكرار الزراعة وسوء الصرف', 'High', 'عالية'),
  ('Bacterial Wilt', 'الذبول البكتيري', 'Bacterial disease', 'مرض بكتيري', 'High soil moisture and warm temperatures', 'رطوبة تربة مرتفعة وحرارة دافئة', 'High', 'عالية'),
  ('Aphids', 'المن', 'Insect pest', 'آفة حشرية', 'Moderate weather, tender new growth and low natural-enemy activity', 'طقس معتدل ونمو جديد غض وقلّة الأعداء الطبيعيين', 'Medium', 'متوسطة'),
  ('Whitefly', 'الذبابة البيضاء', 'Insect pest', 'آفة حشرية', 'Warm dry weather and dense canopies', 'طقس دافئ وجاف ومجموع خضري كثيف', 'High', 'عالية'),
  ('Spider Mites', 'العنكبوت الأحمر', 'Mite pest', 'آفة أكاروسية', 'Hot dry conditions and water stress', 'حرارة مرتفعة وجفاف وإجهاد مائي', 'Medium', 'متوسطة'),
  ('Thrips', 'التربس', 'Insect pest', 'آفة حشرية', 'Warm dry weather and flowering crops', 'طقس دافئ وجاف ومحاصيل مزهرة', 'Medium', 'متوسطة'),
  ('Fall Armyworm', 'دودة الحشد الخريفية', 'Insect pest', 'آفة حشرية', 'Warm conditions with maize and sorghum present', 'ظروف دافئة مع وجود الذرة أو السورجم', 'High', 'عالية'),
  ('Wheat Rust', 'صدأ القمح', 'Fungal disease', 'مرض فطري', 'Humid conditions with moderate temperatures and susceptible varieties', 'رطوبة معتدلة مع أصناف قابلة للإصابة', 'High', 'عالية'),
  ('Root-knot Nematode', 'نيماتودا تعقد الجذور', 'Nematode', 'نيماتودا', 'Sandy soils and warm temperatures with repeated susceptible crops', 'تربة رملية وحرارة دافئة مع تكرار محاصيل قابلة للإصابة', 'Medium', 'متوسطة')
) as v(name_en, name_ar, type_en, type_ar, conditions_en, conditions_ar, severity_en, severity_ar)
where not exists (select 1 from public.disease_pests);

insert into public.crop_diseases (crop_id, disease_id)
select c.id, d.id
from (values
  ('Tomato', 'Late Blight'),
  ('Tomato', 'Early Blight'),
  ('Tomato', 'Powdery Mildew'),
  ('Tomato', 'Fusarium Wilt'),
  ('Tomato', 'Bacterial Wilt'),
  ('Tomato', 'Whitefly'),
  ('Tomato', 'Aphids'),
  ('Tomato', 'Spider Mites'),
  ('Potato', 'Late Blight'),
  ('Potato', 'Early Blight'),
  ('Potato', 'Aphids'),
  ('Potato', 'Root-knot Nematode'),
  ('Wheat', 'Wheat Rust'),
  ('Wheat', 'Powdery Mildew'),
  ('Wheat', 'Aphids'),
  ('Maize', 'Fall Armyworm'),
  ('Maize', 'Downy Mildew'),
  ('Maize', 'Aphids'),
  ('Cucumber', 'Downy Mildew'),
  ('Cucumber', 'Powdery Mildew'),
  ('Cucumber', 'Whitefly'),
  ('Cucumber', 'Thrips'),
  ('Pepper', 'Aphids'),
  ('Pepper', 'Thrips'),
  ('Pepper', 'Spider Mites'),
  ('Onion', 'Thrips'),
  ('Onion', 'Downy Mildew'),
  ('Citrus', 'Aphids'),
  ('Citrus', 'Whitefly'),
  ('Citrus', 'Root-knot Nematode'),
  ('Olive', 'Powdery Mildew'),
  ('Date Palm', 'Root-knot Nematode')
) as v(crop_en, pest_en)
join public.crops c on c.name_en = v.crop_en
join public.disease_pests d on d.name_en = v.pest_en
where not exists (select 1 from public.crop_diseases);

-- -----------------------------------------------------------------------------
-- Treatments (general, non-dose guidance) and pest mappings
-- -----------------------------------------------------------------------------
insert into public.treatments (name_en, name_ar, type_en, type_ar, description_en, description_ar, notes_en, notes_ar)
select v.name_en, v.name_ar, v.type_en, v.type_ar, v.description_en, v.description_ar, v.notes_en, v.notes_ar
from (values
  ('Sanitation and pruning', 'النظافة والتقليم', 'Cultural', 'زراعي', 'Remove severely infected plant parts and improve airflow around the canopy.', 'إزالة الأجزاء المصابة بشدة وتحسين التهوية حول المجموع الخضري.', 'Dispose of infected material away from healthy fields.', 'التخلص من المخلفات المصابة بعيداً عن الحقول السليمة.'),
  ('Irrigation management', 'إدارة الري', 'Cultural', 'زراعي', 'Avoid prolonged leaf wetness and waterlogging; irrigate early in the day.', 'تجنب بقاء الأوراق مبللة لفترة طويلة وتجنب الغمر؛ يُفضل الري في الصباح.', 'Adjust schedule to soil moisture and weather.', 'عدّل الجدول حسب رطوبة التربة والطقس.'),
  ('Balanced nutrition', 'التسميد المتوازن', 'Cultural', 'زراعي', 'Avoid excess nitrogen and maintain balanced potassium and micronutrients.', 'تجنب الإفراط في النيتروجين والحفاظ على توازن البوتاسيوم والعناصر الصغرى.', 'Base rates on soil and tissue analysis.', 'حدد المعدلات بناءً على تحليل التربة والنبات.'),
  ('Host resistance and rotation', 'المقاومة ومناوبة المحاصيل', 'Cultural', 'زراعي', 'Use tolerant varieties and rotate with non-host crops for at least two seasons.', 'استخدم أصنافاً متحملة ونوّب مع محاصيل غير عائلة لمدة موسمين على الأقل.', 'Check local variety recommendations.', 'راجع توصيات الأصناف المحلية.'),
  ('Certified seed and transplants', 'البذور والشتلات المعتمدة', 'Cultural', 'زراعي', 'Use certified disease-free seed and healthy transplants.', 'استخدم بذوراً معتمدة خالية من الأمراض وشتلات سليمة.', 'Inspect transplants before planting.', 'افحص الشتلات قبل الزراعة.'),
  ('Neem oil', 'زيت النيم', 'Biological', 'حيوي', 'A botanical product used against soft-bodied insects and mites.', 'منتج نباتي يُستخدم ضد الحشرات ذات الجسم الرخو والأكاروسات.', 'Follow the product label and apply in cool hours to reduce leaf burn.', 'اتبع بطاقة المنتج ورش في الساعات الباردة لتقليل حرق الأوراق.'),
  ('Insecticidal soap', 'الصابون المبيد للحشرات', 'Biological', 'حيوي', 'Potassium salts of fatty acids for contact control of aphids, whitefly and mites.', 'أملاح البوتاسيوم للأحماض الدهنية لمكافحة المن والذبابة البيضاء والأكاروسات بالملامسة.', 'Target undersides of leaves and repeat per label.', 'استهدف أسطح الأوراق السفلية وأعد التطبيق حسب البطاقة.'),
  ('Bacillus thuringiensis', 'باسيلس ثورينجينسيس', 'Biological', 'حيوي', 'A selective microbial insecticide for caterpillar larvae.', 'مبيد حشري ميكروبي انتقائي ليرقات الحشرات القارضة.', 'Most effective on young larvae; follow the label.', 'الأكثر فعالية على اليرقات الصغيرة؛ اتبع البطاقة.'),
  ('Copper-based fungicide', 'مبيد فطري نحاسي', 'Chemical', 'كيميائي', 'A contact fungicide used in preventive programs for bacterial and fungal leaf diseases.', 'مبيد فطري بالملامسة يُستخدم وقائياً لأمراض الأوراق البكتيرية والفطرية.', 'Use strictly per the product label and local regulations; avoid excess copper accumulation.', 'استخدمه بدقة حسب بطاقة المنتج واللوائح المحلية؛ وتجنب تراكم النحاس.'),
  ('Sulfur-based product', 'منتج على أساس الكبريت', 'Chemical', 'كيميائي', 'A preventive fungicide and miticide for susceptible crops.', 'مبيد فطري وأكاروسي وقائي للمحاصيل القابلة للاستخدام.', 'Do not apply in high heat; check crop sensitivity on the label.', 'لا تستخدمه في الحرارة المرتفعة؛ راجع حساسية المحصول على البطاقة.'),
  ('Semiochemical trapping', 'المصائد الجاذبة', 'Cultural', 'زراعي', 'Use pheromone or sticky traps for monitoring and mass trapping of insect pests.', 'استخدم مصائد الفرمون أو اللاصقة لمراقبة الآفات الحشرية وجمعها.', 'Record trap counts to time other interventions.', 'سجّل أعداد المصائد لتوقيت التدخلات الأخرى.'),
  ('Solarization or soil treatment', 'التشميس أو معالجة التربة', 'Cultural', 'زراعي', 'Reduce soil-borne inoculum using solarization or approved soil treatments.', 'تقليل اللقاح المحمول بالتربة بالتشميس أو المعالجات المعتمدة.', 'Apply before planting and according to local guidance.', 'طبّق قبل الزراعة ووفق الإرشاد المحلي.')
) as v(name_en, name_ar, type_en, type_ar, description_en, description_ar, notes_en, notes_ar)
where not exists (select 1 from public.treatments);

insert into public.issue_treatments (issue_id, treatment_id)
select d.id, t.id
from (values
  ('Late Blight', 'Sanitation and pruning'),
  ('Late Blight', 'Irrigation management'),
  ('Late Blight', 'Copper-based fungicide'),
  ('Early Blight', 'Sanitation and pruning'),
  ('Early Blight', 'Balanced nutrition'),
  ('Early Blight', 'Copper-based fungicide'),
  ('Powdery Mildew', 'Sanitation and pruning'),
  ('Powdery Mildew', 'Sulfur-based product'),
  ('Powdery Mildew', 'Balanced nutrition'),
  ('Downy Mildew', 'Irrigation management'),
  ('Downy Mildew', 'Sanitation and pruning'),
  ('Downy Mildew', 'Copper-based fungicide'),
  ('Fusarium Wilt', 'Host resistance and rotation'),
  ('Fusarium Wilt', 'Solarization or soil treatment'),
  ('Bacterial Wilt', 'Host resistance and rotation'),
  ('Bacterial Wilt', 'Irrigation management'),
  ('Aphids', 'Neem oil'),
  ('Aphids', 'Insecticidal soap'),
  ('Whitefly', 'Semiochemical trapping'),
  ('Whitefly', 'Insecticidal soap'),
  ('Whitefly', 'Neem oil'),
  ('Spider Mites', 'Neem oil'),
  ('Spider Mites', 'Sulfur-based product'),
  ('Thrips', 'Semiochemical trapping'),
  ('Thrips', 'Insecticidal soap'),
  ('Fall Armyworm', 'Bacillus thuringiensis'),
  ('Fall Armyworm', 'Semiochemical trapping'),
  ('Wheat Rust', 'Host resistance and rotation'),
  ('Wheat Rust', 'Balanced nutrition'),
  ('Wheat Rust', 'Copper-based fungicide'),
  ('Root-knot Nematode', 'Host resistance and rotation'),
  ('Root-knot Nematode', 'Solarization or soil treatment')
) as v(pest_en, treatment_en)
join public.disease_pests d on d.name_en = v.pest_en
join public.treatments t on t.name_en = v.treatment_en
where not exists (select 1 from public.issue_treatments);

-- -----------------------------------------------------------------------------
-- Fertilizers
-- -----------------------------------------------------------------------------
insert into public.fertilizers (name_en, name_ar, type_en, type_ar, usage_en, usage_ar, composition)
select v.name_en, v.name_ar, v.type_en, v.type_ar, v.usage_en, v.usage_ar, v.composition
from (values
  ('Urea', 'يوريا', 'Nitrogen', 'نيتروجيني', 'Nitrogen source for vegetative growth; split applications with irrigation.', 'مصدر نيتروجيني للنمو الخضري؛ يُقسم على دفعات مع الري.', '46-0-0'),
  ('Ammonium Nitrate', 'نترات الأمونيوم', 'Nitrogen', 'نيتروجيني', 'Fast-acting nitrogen fertilizer for side-dressing.', 'سماد نيتروجيني سريع المفعول للتسميد الجانبي.', '33.5-0-0'),
  ('Calcium Nitrate', 'نترات الكالسيوم', 'Nitrogen + Calcium', 'نيتروجيني + كالسيوم', 'Nitrogen with calcium for vegetables and fruit quality.', 'نيتروجين مع كالسيوم لتحسين جودة الخضروات والفاكهة.', '15.5-0-0 + 26% CaO'),
  ('Monoammonium Phosphate', 'أحادي فوسفات الأمونيوم', 'Phosphorus + Nitrogen', 'فوسفاتي + نيتروجيني', 'Starter phosphorus source at planting.', 'مصدر فوسفوري للبداية عند الزراعة.', '12-61-0'),
  ('Diammonium Phosphate', 'ثنائي فوسفات الأمونيوم', 'Phosphorus + Nitrogen', 'فوسفاتي + نيتروجيني', 'Basal phosphorus source for root establishment.', 'مصدر فوسفوري أساسي لتأسيس الجذور.', '18-46-0'),
  ('Potassium Sulfate', 'سلفات البوتاسيوم', 'Potassium + Sulfur', 'بوتاسي + كبريت', 'Low-chloride potassium for sensitive crops and fruit quality.', 'بوتاسيوم منخفض الكلور للمحاصيل الحساسة وجودة الثمار.', '0-0-50 + 18% S'),
  ('Potassium Chloride', 'كلوريد البوتاسيوم', 'Potassium', 'بوتاسي', 'Economical potassium source for chloride-tolerant crops.', 'مصدر بوتاسي اقتصادي للمحاصيل المتحملة للكلور.', '0-0-60'),
  ('NPK 20-20-20', 'سماد مركب 20-20-20', 'Balanced compound', 'مركب متوازن', 'Water-soluble balanced fertilizer for fertigation during active growth.', 'سماد مركب ذواب للري التسميدي خلال النمو النشط.', '20-20-20 + micronutrients'),
  ('Compost', 'كمبوست', 'Organic', 'عضوي', 'Improves soil structure, water holding capacity and microbial activity.', 'يحسن بناء التربة وقدرتها على الاحتفاظ بالماء ونشاط الكائنات الدقيقة.', 'Organic matter'),
  ('Humic Acid', 'حمض الهيوميك', 'Organic biostimulant', 'منشط عضوي', 'Supports root development and nutrient uptake with irrigation.', 'يدعم نمو الجذور وامتصاص العناصر مع مياه الري.', 'Humic substances')
) as v(name_en, name_ar, type_en, type_ar, usage_en, usage_ar, composition)
where not exists (select 1 from public.fertilizers);

insert into public.fertilizer_types (name_ar, name_en, type_ar, type_en, description_ar, description_en, usage_ar, usage_en, composition)
select v.name_ar, v.name_en, v.type_ar, v.type_en, v.description_ar, v.description_en, v.usage_ar, v.usage_en, v.composition
from (values
  ('يوريا', 'Urea', 'نيتروجيني', 'Nitrogen', 'سماد نيتروجيني مركّز للنمو الخضري.', 'Concentrated nitrogen fertilizer for vegetative growth.', 'يُقسم على دفعات مع الري أو التسميد الجانبي.', 'Split applications with irrigation or side-dressing.', '46-0-0'),
  ('نترات الأمونيوم', 'Ammonium Nitrate', 'نيتروجيني', 'Nitrogen', 'سماد نيتروجيني سريع التأثير.', 'Fast-acting nitrogen fertilizer.', 'يُستخدم للتسميد الجانبي حسب تحليل التربة.', 'Used for side-dressing based on soil analysis.', '33.5-0-0'),
  ('نترات الكالسيوم', 'Calcium Nitrate', 'نيتروجيني وكالسيوم', 'Nitrogen and Calcium', 'مصدر مزدوج للنيتروجين والكالسيوم.', 'Dual source of nitrogen and calcium.', 'مناسب للخضروات والفاكهة عبر الري.', 'Suitable for vegetables and fruit through fertigation.', '15.5-0-0 + 26% CaO'),
  ('سلفات البوتاسيوم', 'Potassium Sulfate', 'بوتاسي', 'Potassium', 'بوتاسيوم منخفض الكلور.', 'Low-chloride potassium source.', 'للمحاصيل الحساسة للكلور وجودة الثمار.', 'For chloride-sensitive crops and fruit quality.', '0-0-50 + 18% S'),
  ('كلوريد البوتاسيوم', 'Potassium Chloride', 'بوتاسي', 'Potassium', 'مصدر بوتاسي اقتصادي.', 'Economical potassium source.', 'للمحاصيل المتحملة للكلور.', 'For chloride-tolerant crops.', '0-0-60'),
  ('سماد مركب متوازن', 'Balanced NPK', 'مركب', 'Compound', 'سماد ذواب متوازن للري التسميدي.', 'Water-soluble balanced fertilizer for fertigation.', 'خلال مراحل النمو النشط.', 'During active growth stages.', '20-20-20'),
  ('كمبوست', 'Compost', 'عضوي', 'Organic', 'محسن تربة عضوي.', 'Organic soil amendment.', 'يُضاف قبل الزراعة ويُخلط بالتربة.', 'Incorporated before planting.', 'Organic matter')
) as v(name_ar, name_en, type_ar, type_en, description_ar, description_en, usage_ar, usage_en, composition)
where not exists (select 1 from public.fertilizer_types);

-- -----------------------------------------------------------------------------
-- Pesticides reference (always follow product label and local rules)
-- -----------------------------------------------------------------------------
insert into public.pesticides (name_en, name_ar, target_en, target_ar, usage_en, usage_ar, active_ingredients)
select v.name_en, v.name_ar, v.target_en, v.target_ar, v.usage_en, v.usage_ar, v.active_ingredients
from (values
  ('Neem oil', 'زيت النيم', 'Aphids, whitefly, mites', 'المن، الذبابة البيضاء، الأكاروسات', 'Foliar spray in cool hours per label.', 'رش ورقي في الساعات الباردة حسب البطاقة.', 'Azadirachtin'),
  ('Insecticidal soap', 'الصابون المبيد للحشرات', 'Aphids, whitefly, mites', 'المن، الذبابة البيضاء، الأكاروسات', 'Contact spray covering leaf undersides.', 'رش بالملامسة يغطي أسطح الأوراق السفلية.', 'Potassium salts of fatty acids'),
  ('Bacillus thuringiensis', 'باسيلس ثورينجينسيس', 'Caterpillar larvae', 'يرقات الحشرات القارضة', 'Target young larvae per label.', 'يستهدف اليرقات الصغيرة حسب البطاقة.', 'Bacillus thuringiensis'),
  ('Copper hydroxide', 'هيدروكسيد النحاس', 'Bacterial and fungal leaf diseases', 'الأمراض البكتيرية والفطرية للأوراق', 'Preventive spray per label.', 'رش وقائي حسب البطاقة.', 'Copper hydroxide'),
  ('Sulfur', 'الكبريت', 'Powdery mildew and mites', 'البياض الدقيقي والأكاروسات', 'Avoid high temperatures and sensitive crops.', 'يُتجنب في الحرارة المرتفعة والمحاصيل الحساسة.', 'Sulfur'),
  ('Spinosad', 'سبينوساد', 'Thrips and caterpillar larvae', 'التربس ويرقات الحشرات', 'Rotate modes of action per label.', 'ناوب طرق التأثير حسب البطاقة.', 'Spinosad')
) as v(name_en, name_ar, target_en, target_ar, usage_en, usage_ar, active_ingredients)
where not exists (select 1 from public.pesticides);

insert into public.pesticide_types (name_ar, name_en, target_ar, target_en, usage_ar, usage_en, active_ingredient, safety_ar, safety_en)
select v.name_ar, v.name_en, v.target_ar, v.target_en, v.usage_ar, v.usage_en, v.active_ingredient, v.safety_ar, v.safety_en
from (values
  ('زيت النيم', 'Neem oil', 'المن والذبابة البيضاء والأكاروسات', 'Aphids, whitefly and mites', 'رش ورقي حسب البطاقة.', 'Foliar spray per label.', 'Azadirachtin', 'تجنب الرش في الحرارة المرتفعة.', 'Avoid spraying in high heat.'),
  ('صابون مبيد للحشرات', 'Insecticidal soap', 'المن والذبابة البيضاء والأكاروسات', 'Aphids, whitefly and mites', 'رش بالملامسة.', 'Contact spray.', 'Potassium salts of fatty acids', 'اختبر على مساحة صغيرة أولاً.', 'Test on a small area first.'),
  ('باسيلس ثورينجينسيس', 'Bacillus thuringiensis', 'يرقات الحشرات القارضة', 'Caterpillar larvae', 'على اليرقات الصغيرة حسب البطاقة.', 'On young larvae per label.', 'Bacillus thuringiensis', 'اتبع فترة الأمان قبل الحصاد.', 'Follow the pre-harvest interval on the label.'),
  ('مبيد نحاسي', 'Copper-based fungicide', 'الأمراض البكتيرية والفطرية', 'Bacterial and fungal diseases', 'رش وقائي حسب البطاقة.', 'Preventive spray per label.', 'Copper compounds', 'اتبع البطاقة واللوائح المحلية.', 'Follow the label and local regulations.'),
  ('الكبريت', 'Sulfur', 'البياض الدقيقي والأكاروسات', 'Powdery mildew and mites', 'حسب البطاقة.', 'Per label.', 'Sulfur', 'لا يُستخدم في الحرارة المرتفعة.', 'Do not use in high heat.'),
  ('سبينوساد', 'Spinosad', 'التربس ويرقات الحشرات', 'Thrips and caterpillar larvae', 'مع مناوبة طرق التأثير.', 'Rotate modes of action.', 'Spinosad', 'اتبع فترة الأمان والبطاقة.', 'Follow the pre-harvest interval and label.')
) as v(name_ar, name_en, target_ar, target_en, usage_ar, usage_en, active_ingredient, safety_ar, safety_en)
where not exists (select 1 from public.pesticide_types);

-- -----------------------------------------------------------------------------
-- Soil types and soil standards
-- -----------------------------------------------------------------------------
insert into public.soil_types (name_en, name_ar, texture_en, texture_ar, drainage_en, drainage_ar, water_holding_capacity_en, water_holding_capacity_ar, ph_range, salinity_ec, notes_en, notes_ar)
select v.name_en, v.name_ar, v.texture_en, v.texture_ar, v.drainage_en, v.drainage_ar, v.water_en, v.water_ar, v.ph_range, v.salinity_ec, v.notes_en, v.notes_ar
from (values
  ('Sandy', 'رملية', 'Coarse', 'خشنة', 'Rapid', 'سريعة', 'Low', 'منخفضة', '5.5-8.0', 1.5, 'Low water and nutrient retention; frequent irrigation.', 'احتفاظ ضعيف بالماء والعناصر؛ تحتاج ري متكرر.'),
  ('Sandy Loam', 'طميية رملية', 'Moderately coarse', 'خشنة إلى متوسطة', 'Good', 'جيدة', 'Moderate', 'متوسطة', '6.0-8.0', 2.0, 'Suitable for most vegetables and field crops.', 'مناسبة لمعظم الخضروات والمحاصيل الحقلية.'),
  ('Loam', 'طميية', 'Medium', 'متوسطة', 'Good', 'جيدة', 'High', 'عالية', '6.0-7.8', 2.5, 'Balanced texture ideal for many crops.', 'قوام متوازن مثالي لكثير من المحاصيل.'),
  ('Clay Loam', 'طميية طينية', 'Moderately fine', 'ناعمة إلى متوسطة', 'Moderate', 'متوسطة', 'High', 'عالية', '6.0-7.8', 3.0, 'Good fertility; manage irrigation to avoid compaction.', 'خصوبة جيدة؛ تُدار عملية الري لتجنب الانضغاط.'),
  ('Clay', 'طينية', 'Fine', 'ناعمة', 'Slow', 'بطيئة', 'Very high', 'عالية جداً', '6.0-8.0', 3.5, 'Prone to waterlogging; improve structure with organic matter.', 'تتعرض للغمر؛ يُحسّن بناؤها بالمادة العضوية.'),
  ('Calcareous', 'كلسية', 'Variable', 'متفاوتة', 'Moderate', 'متوسطة', 'Moderate', 'متوسطة', '7.5-8.5', 4.0, 'High calcium carbonate; watch phosphorus and micronutrient availability.', 'عالية كربونات الكالسيوم؛ راقب توافر الفوسفور والعناصر الصغرى.'),
  ('Saline', 'ملحية', 'Variable', 'متفاوتة', 'Moderate', 'متوسطة', 'Moderate', 'متوسطة', '7.0-8.5', 8.0, 'Requires salt-tolerant crops, leaching and careful drainage.', 'تحتاج محاصيل متحملة للملوحة وغسيلاً وصرفاً جيداً.')
) as v(name_en, name_ar, texture_en, texture_ar, drainage_en, drainage_ar, water_en, water_ar, ph_range, salinity_ec, notes_en, notes_ar)
where not exists (select 1 from public.soil_types);

insert into public.soil_standards (parameter, parameter_ar, unit, optimal_min, optimal_max, low_threshold, high_threshold, notes_ar, notes_en)
select v.parameter, v.parameter_ar, v.unit, v.optimal_min, v.optimal_max, v.low_threshold, v.high_threshold, v.notes_ar, v.notes_en
from (values
  ('pH', 'درجة الحموضة', 'pH', 6.0, 7.5, 5.5, 8.0, 'نطاق مناسب لمعظم المحاصيل مع اختلافات حسب النوع.', 'Suitable range for most crops with crop-specific variation.'),
  ('EC', 'التوصيل الكهربائي', 'dS/m', 0.5, 2.5, 0.2, 4.0, 'قيم أعلى تدل على ملوحة متزايدة تؤثر على المحاصيل الحساسة.', 'Higher values indicate salinity that affects sensitive crops.'),
  ('Organic Matter', 'المادة العضوية', '%', 1.5, 4.0, 0.8, 6.0, 'المادة العضوية تحسن بناء التربة واحتفاظها بالماء.', 'Organic matter improves soil structure and water retention.'),
  ('Nitrogen (N)', 'النيتروجين', 'mg/kg', 20.0, 50.0, 10.0, 80.0, 'قد تختلف القيم حسب طريقة التحليل.', 'Values may vary by test method.'),
  ('Phosphorus (P)', 'الفوسفور', 'mg/kg', 10.0, 30.0, 5.0, 60.0, 'قد يقل التوافر في التربة الكلسية والقلوية.', 'Availability can decrease in calcareous and alkaline soils.'),
  ('Potassium (K)', 'البوتاسيوم', 'mg/kg', 150.0, 300.0, 80.0, 500.0, 'مهم لجودة الثمار ومقاومة الإجهاد.', 'Important for fruit quality and stress tolerance.'),
  ('Calcium (Ca)', 'الكالسيوم', 'meq/100g', 2.0, 8.0, 1.0, 15.0, 'يرتبط بتوازن المغذيات وجودة الجدر الخلوية.', 'Linked to nutrient balance and cell wall quality.'),
  ('Magnesium (Mg)', 'المغنيسيوم', 'meq/100g', 0.5, 2.5, 0.2, 5.0, 'نقصه شائع في التربة الفقيرة أو ذات البوتاسيوم المرتفع.', 'Deficiency is common in poor soils or those high in potassium.')
) as v(parameter, parameter_ar, unit, optimal_min, optimal_max, low_threshold, high_threshold, notes_ar, notes_en)
where not exists (select 1 from public.soil_standards);

-- -----------------------------------------------------------------------------
-- Active ML model registry metadata (descriptive, no performance claims)
-- -----------------------------------------------------------------------------
insert into public.ml_models_registry (name, model_type, version, accuracy, is_active, description, metadata)
select v.name, v.model_type, v.version, v.accuracy, v.is_active, v.description, v.metadata
from (values
  ('NDVI Crop Health Index', 'vegetation_index', '1.0.0', null::numeric, true, 'Normalized Difference Vegetation Index computed from Sentinel-2 bands clipped to the field boundary.', '{"source":"sentinel-2-l2a","bands":["B04","B08"]}'::jsonb),
  ('Radar Vegetation Response', 'sar_backscatter', '1.0.0', null::numeric, true, 'Sentinel-1 VV/VH backscatter summary used for cloud-independent field monitoring.', '{"source":"sentinel-1-grd","polarizations":["VV","VH"]}'::jsonb),
  ('Field Observation Review Assistant', 'language_model', '1.0.0', null::numeric, true, 'Groq-hosted structured review that summarises verified field observations without inventing readings.', '{"provider":"groq","primary_model":"openai/gpt-oss-120b"}'::jsonb)
) as v(name, model_type, version, accuracy, is_active, description, metadata)
where not exists (select 1 from public.ml_models_registry);
