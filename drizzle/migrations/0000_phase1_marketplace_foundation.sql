CREATE TYPE public.provider_type AS ENUM ('individual','business');
CREATE TYPE public.service_location_type AS ENUM ('at_provider','at_customer','both','pickup_delivery');
CREATE TYPE public.pricing_model AS ENUM ('fixed','hourly','starting_from','quote');
CREATE TYPE public.booking_type AS ENUM ('instant','scheduled','pickup_delivery');

CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TABLE public.countries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  iso_code text NOT NULL UNIQUE CHECK (char_length(iso_code) = 2),
  name text NOT NULL,
  currency_code text NOT NULL CHECK (char_length(currency_code) = 3),
  phone_code text NOT NULL,
  default_language text NOT NULL DEFAULT 'en',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.regions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id uuid NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_id, slug)
);
CREATE TABLE public.cities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id uuid NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  region_id uuid NOT NULL REFERENCES public.regions(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug text NOT NULL,
  latitude numeric(9,6),
  longitude numeric(9,6),
  is_featured boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 100,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_id, slug)
);
CREATE INDEX cities_region_id_idx ON public.cities (region_id);

CREATE TABLE public.service_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid REFERENCES public.service_categories(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  icon text,
  image_url text,
  default_booking_type public.booking_type NOT NULL DEFAULT 'scheduled',
  sort_order integer NOT NULL DEFAULT 100,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX service_categories_parent_id_idx ON public.service_categories (parent_id);
CREATE TRIGGER service_categories_updated_at BEFORE UPDATE ON public.service_categories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.provider_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid,
  provider_type public.provider_type NOT NULL DEFAULT 'individual',
  display_name text NOT NULL,
  slug text NOT NULL UNIQUE,
  tagline text,
  bio text,
  logo_url text,
  cover_url text,
  gallery text[] NOT NULL DEFAULT '{}',
  primary_category_id uuid REFERENCES public.service_categories(id) ON DELETE SET NULL,
  country_id uuid NOT NULL REFERENCES public.countries(id),
  city_id uuid NOT NULL REFERENCES public.cities(id),
  neighborhood text,
  address_line text,
  latitude numeric(9,6),
  longitude numeric(9,6),
  service_location_type public.service_location_type NOT NULL DEFAULT 'at_provider',
  currency_code text NOT NULL DEFAULT 'NGN' CHECK (char_length(currency_code) = 3),
  travel_fee_minor bigint CHECK (travel_fee_minor IS NULL OR travel_fee_minor >= 0),
  min_booking_minor bigint CHECK (min_booking_minor IS NULL OR min_booking_minor >= 0),
  accepts_instant boolean NOT NULL DEFAULT false,
  is_verified boolean NOT NULL DEFAULT false,
  verified_at timestamptz,
  rating_avg numeric(3,2) NOT NULL DEFAULT 0 CHECK (rating_avg >= 0 AND rating_avg <= 5),
  rating_count integer NOT NULL DEFAULT 0 CHECK (rating_count >= 0),
  completed_bookings integer NOT NULL DEFAULT 0 CHECK (completed_bookings >= 0),
  response_rate numeric(5,2) CHECK (response_rate IS NULL OR (response_rate >= 0 AND response_rate <= 100)),
  is_active boolean NOT NULL DEFAULT true,
  is_sample boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX provider_profiles_city_id_idx ON public.provider_profiles (city_id);
CREATE INDEX provider_profiles_country_id_idx ON public.provider_profiles (country_id);
CREATE INDEX provider_profiles_primary_category_id_idx ON public.provider_profiles (primary_category_id);
CREATE INDEX provider_profiles_owner_user_id_idx ON public.provider_profiles (owner_user_id);
CREATE TRIGGER provider_profiles_updated_at BEFORE UPDATE ON public.provider_profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.provider_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.provider_profiles(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.service_categories(id),
  name text NOT NULL,
  description text,
  pricing_model public.pricing_model NOT NULL DEFAULT 'fixed',
  price_minor bigint CHECK (price_minor IS NULL OR price_minor >= 0),
  currency_code text NOT NULL DEFAULT 'NGN' CHECK (char_length(currency_code) = 3),
  duration_minutes integer CHECK (duration_minutes IS NULL OR duration_minutes > 0),
  service_location_type public.service_location_type NOT NULL DEFAULT 'at_provider',
  booking_type public.booking_type NOT NULL DEFAULT 'scheduled',
  photo_url text,
  sort_order integer NOT NULL DEFAULT 100,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT provider_services_price_required CHECK (pricing_model = 'quote' OR price_minor IS NOT NULL)
);
CREATE INDEX provider_services_provider_id_idx ON public.provider_services (provider_id);
CREATE INDEX provider_services_category_id_idx ON public.provider_services (category_id);
CREATE TRIGGER provider_services_updated_at BEFORE UPDATE ON public.provider_services FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

GRANT SELECT ON public.countries, public.regions, public.cities, public.service_categories, public.provider_profiles, public.provider_services TO anon, authenticated;
GRANT ALL ON public.countries, public.regions, public.cities, public.service_categories, public.provider_profiles, public.provider_services TO service_role;

ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_services ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active countries" ON public.countries FOR SELECT TO anon, authenticated USING (is_active);
CREATE POLICY "Anyone can view regions" ON public.regions FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can view active cities" ON public.cities FOR SELECT TO anon, authenticated USING (is_active);
CREATE POLICY "Anyone can view active categories" ON public.service_categories FOR SELECT TO anon, authenticated USING (is_active);
CREATE POLICY "Anyone can view active providers" ON public.provider_profiles FOR SELECT TO anon, authenticated USING (is_active);
CREATE POLICY "Anyone can view active services" ON public.provider_services FOR SELECT TO anon, authenticated USING (is_active);

-- Matching/search module: eligibility + ranking live here, separate from presentation.
CREATE OR REPLACE FUNCTION public.search_providers(
  p_query text DEFAULT NULL,
  p_category_slug text DEFAULT NULL,
  p_city_slug text DEFAULT NULL,
  p_location_type text DEFAULT NULL,
  p_sort text DEFAULT 'recommended',
  p_limit integer DEFAULT 24,
  p_offset integer DEFAULT 0
) RETURNS TABLE (
  id uuid, slug text, display_name text, provider_type public.provider_type, tagline text,
  cover_url text, logo_url text, neighborhood text, city_name text, city_slug text, region_name text,
  category_name text, category_slug text, category_image_url text,
  service_location_type public.service_location_type, currency_code text,
  is_verified boolean, is_sample boolean, rating_avg numeric, rating_count integer, completed_bookings integer,
  from_price_minor bigint, service_count integer, matched_services text[], total_count bigint
) LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH q AS (
    SELECT NULLIF(lower(btrim(coalesce(p_query, ''))), '') AS term
  ),
  cats AS (
    SELECT c.id FROM service_categories c
    LEFT JOIN service_categories p ON p.id = c.parent_id
    WHERE p_category_slug IS NULL OR c.slug = p_category_slug OR p.slug = p_category_slug
  ),
  svc AS (
    SELECT s.provider_id, s.name, s.price_minor, s.sort_order,
      (SELECT term FROM q) IS NOT NULL AND (
        position((SELECT term FROM q) in lower(s.name)) > 0
        OR position((SELECT term FROM q) in lower(coalesce(s.description, ''))) > 0
        OR position((SELECT term FROM q) in lower(c.name)) > 0
        OR position((SELECT term FROM q) in lower(coalesce(pc.name, ''))) > 0
      ) AS term_hit
    FROM provider_services s
    JOIN service_categories c ON c.id = s.category_id
    LEFT JOIN service_categories pc ON pc.id = c.parent_id
    WHERE s.is_active
      AND s.category_id IN (SELECT cats.id FROM cats)
      AND (
        p_location_type IS NULL
        OR (p_location_type = 'at_provider' AND s.service_location_type IN ('at_provider','both'))
        OR (p_location_type = 'at_customer' AND s.service_location_type IN ('at_customer','both'))
        OR (p_location_type = 'pickup_delivery' AND s.service_location_type = 'pickup_delivery')
      )
  ),
  agg AS (
    SELECT provider_id, min(price_minor) AS from_price_minor, count(*)::integer AS service_count,
      bool_or(term_hit) AS any_hit,
      coalesce((array_agg(name ORDER BY sort_order, name) FILTER (WHERE term_hit))[1:3], '{}') AS matched_services
    FROM svc GROUP BY provider_id
  ),
  matched AS (
    SELECT p.id, p.slug, p.display_name, p.provider_type, p.tagline, p.cover_url, p.logo_url, p.neighborhood,
      ci.name AS city_name, ci.slug AS city_slug, r.name AS region_name,
      pc.name AS category_name, pc.slug AS category_slug, pc.image_url AS category_image_url,
      p.service_location_type, p.currency_code, p.is_verified, p.is_sample, p.rating_avg, p.rating_count,
      p.completed_bookings, a.from_price_minor, a.service_count, a.matched_services
    FROM provider_profiles p
    JOIN agg a ON a.provider_id = p.id
    JOIN cities ci ON ci.id = p.city_id
    JOIN regions r ON r.id = ci.region_id
    LEFT JOIN service_categories pc ON pc.id = p.primary_category_id
    WHERE p.is_active
      AND (p_city_slug IS NULL OR ci.slug = p_city_slug)
      AND (
        (SELECT term FROM q) IS NULL OR a.any_hit
        OR position((SELECT term FROM q) in lower(p.display_name)) > 0
        OR position((SELECT term FROM q) in lower(coalesce(p.tagline, ''))) > 0
        OR position((SELECT term FROM q) in lower(coalesce(p.neighborhood, ''))) > 0
      )
  )
  SELECT m.*, count(*) OVER () AS total_count
  FROM matched m
  ORDER BY
    CASE WHEN p_sort = 'price_low' THEN m.from_price_minor END ASC NULLS LAST,
    CASE WHEN p_sort = 'rating' THEN m.rating_avg END DESC NULLS LAST,
    m.is_verified DESC,
    (m.rating_avg * ln(m.rating_count + 1)) DESC,
    m.completed_bookings DESC,
    m.display_name ASC,
    m.id ASC
  LIMIT least(greatest(coalesce(p_limit, 24), 1), 60)
  OFFSET greatest(coalesce(p_offset, 0), 0);
$$;
GRANT EXECUTE ON FUNCTION public.search_providers(text, text, text, text, text, integer, integer) TO anon, authenticated, service_role;

-- ===== Reference data =====
INSERT INTO public.countries (iso_code, name, currency_code, phone_code, default_language) VALUES ('NG', 'Nigeria', 'NGN', '+234', 'en');

INSERT INTO public.regions (country_id, name, slug)
SELECT (SELECT id FROM public.countries WHERE iso_code = 'NG'), v.name, v.slug FROM (VALUES
 ('Abia','abia'),('Adamawa','adamawa'),('Akwa Ibom','akwa-ibom'),('Anambra','anambra'),('Bauchi','bauchi'),('Bayelsa','bayelsa'),
 ('Benue','benue'),('Borno','borno'),('Cross River','cross-river'),('Delta','delta'),('Ebonyi','ebonyi'),('Edo','edo'),
 ('Ekiti','ekiti'),('Enugu','enugu'),('Federal Capital Territory','fct'),('Gombe','gombe'),('Imo','imo'),('Jigawa','jigawa'),
 ('Kaduna','kaduna'),('Kano','kano'),('Katsina','katsina'),('Kebbi','kebbi'),('Kogi','kogi'),('Kwara','kwara'),('Lagos','lagos'),
 ('Nasarawa','nasarawa'),('Niger','niger'),('Ogun','ogun'),('Ondo','ondo'),('Osun','osun'),('Oyo','oyo'),('Plateau','plateau'),
 ('Rivers','rivers'),('Sokoto','sokoto'),('Taraba','taraba'),('Yobe','yobe'),('Zamfara','zamfara')
) AS v(name, slug);

INSERT INTO public.cities (country_id, region_id, name, slug, latitude, longitude, is_featured, sort_order)
SELECT r.country_id, r.id, v.name, v.slug, v.lat, v.lng, v.featured, v.ord FROM (VALUES
 ('lagos','Lagos','lagos',6.524400,3.379200,true,1),
 ('fct','Abuja','abuja',9.076500,7.398600,true,2),
 ('rivers','Port Harcourt','port-harcourt',4.815600,7.049800,true,3),
 ('oyo','Ibadan','ibadan',7.377500,3.947000,true,4),
 ('kano','Kano','kano',12.002200,8.592000,true,5),
 ('enugu','Enugu','enugu',6.458400,7.546400,true,6),
 ('edo','Benin City','benin-city',6.335000,5.603700,true,7),
 ('kaduna','Kaduna','kaduna',10.510500,7.416500,false,8),
 ('ogun','Abeokuta','abeokuta',7.147500,3.361900,false,9),
 ('akwa-ibom','Uyo','uyo',5.037700,7.912800,false,10),
 ('imo','Owerri','owerri',5.476000,7.025800,false,11),
 ('cross-river','Calabar','calabar',4.958900,8.326900,false,12),
 ('plateau','Jos','jos',9.896500,8.858300,false,13),
 ('kwara','Ilorin','ilorin',8.496600,4.542100,false,14),
 ('delta','Warri','warri',5.554400,5.793200,false,15),
 ('anambra','Onitsha','onitsha',6.149800,6.785700,false,16)
) AS v(region_slug, name, slug, lat, lng, featured, ord)
JOIN public.regions r ON r.slug = v.region_slug;

INSERT INTO public.service_categories (name, slug, description, icon, default_booking_type, sort_order) VALUES
 ('Hair and Beauty','hair-beauty','Braids, wigs, makeup, nails and lashes from trusted stylists.','sparkles','scheduled',1),
 ('Barbers and Salons','barbers-salons','Fresh cuts, fades, beard grooming and salon care.','scissors','scheduled',2),
 ('Spa and Wellness','spa-wellness','Massage, facials and body treatments to help you unwind.','flower','scheduled',3),
 ('Cleaning','cleaning','Home, office and deep cleaning by vetted cleaners.','spray-can','instant',4),
 ('Laundry and Dry Cleaning','laundry-dry-cleaning','Wash, iron and dry cleaning with pickup and delivery.','shirt','pickup_delivery',5),
 ('Plumbing','plumbing','Leaks, blockages, installations and borehole plumbing.','wrench','instant',6),
 ('Electrical Services','electrical','Wiring, fault finding, inverter and solar installation.','zap','instant',7),
 ('Air Conditioning','air-conditioning','AC installation, servicing, gas refill and repairs.','wind','instant',8),
 ('Home Repairs','home-repairs','Carpentry, painting, tiling and general handyman work.','hammer','instant',9),
 ('Car Wash and Detailing','car-wash-detailing','Exterior wash, interior detailing and mobile car care.','car','instant',10),
 ('Moving Services','moving','Home and office moves, packing and haulage.','truck','scheduled',11),
 ('Photography and Videography','photography-videography','Portraits, weddings, events and product shoots.','camera','scheduled',12),
 ('Events and Catering','events-catering','Caterers, small chops, decor and event planning.','party-popper','scheduled',13),
 ('Gardening and Landscaping','gardening-landscaping','Lawn care, planting and landscape design.','leaf','scheduled',14),
 ('Pest Control','pest-control','Fumigation and treatment for homes and offices.','bug','scheduled',15),
 ('Fitness and Personal Training','fitness-training','Personal trainers, group classes and home workouts.','dumbbell','scheduled',16),
 ('Tutoring','tutoring','Home lessons, exam prep and skills coaching.','graduation-cap','scheduled',17),
 ('Other Professional Services','professional-services','Skilled professionals for everything else.','briefcase','scheduled',18);

INSERT INTO public.service_categories (parent_id, name, slug, default_booking_type, sort_order)
SELECT p.id, v.name, v.slug, p.default_booking_type, v.ord FROM (VALUES
 ('hair-beauty','Braids and Weaves','braids-weaves',1),('hair-beauty','Wigs and Installations','wigs-installations',2),('hair-beauty','Makeup','makeup',3),('hair-beauty','Nails','nails',4),('hair-beauty','Lashes and Brows','lashes-brows',5),
 ('barbers-salons','Haircuts','haircuts',1),('barbers-salons','Beard Grooming','beard-grooming',2),('barbers-salons','Hair Colour','hair-colour',3),
 ('spa-wellness','Massage','massage',1),('spa-wellness','Facials','facials',2),('spa-wellness','Body Treatments','body-treatments',3),
 ('cleaning','Home Cleaning','home-cleaning',1),('cleaning','Deep Cleaning','deep-cleaning',2),('cleaning','Office Cleaning','office-cleaning',3),('cleaning','Post-Construction Cleaning','post-construction-cleaning',4),
 ('laundry-dry-cleaning','Wash and Fold','wash-fold',1),('laundry-dry-cleaning','Dry Cleaning','dry-cleaning',2),('laundry-dry-cleaning','Ironing','ironing',3),
 ('plumbing','Leak Repairs','leak-repairs',1),('plumbing','Drain Unblocking','drain-unblocking',2),('plumbing','Fixture Installation','fixture-installation',3),
 ('electrical','Wiring and Repairs','wiring-repairs',1),('electrical','Inverter and Solar','inverter-solar',2),('electrical','Generator Repairs','generator-repairs',3),
 ('air-conditioning','AC Servicing','ac-servicing',1),('air-conditioning','AC Installation','ac-installation',2),('air-conditioning','AC Repairs','ac-repairs',3),
 ('home-repairs','Carpentry','carpentry',1),('home-repairs','Painting','painting',2),('home-repairs','Tiling','tiling',3),('home-repairs','Handyman','handyman',4),
 ('car-wash-detailing','Car Wash','car-wash',1),('car-wash-detailing','Interior Detailing','interior-detailing',2),('car-wash-detailing','Mobile Car Wash','mobile-car-wash',3),
 ('moving','Home Moves','home-moves',1),('moving','Office Moves','office-moves',2),('moving','Packing','packing',3),
 ('photography-videography','Portraits','portraits',1),('photography-videography','Weddings and Events','weddings-events',2),('photography-videography','Video Production','video-production',3),
 ('events-catering','Catering','catering',1),('events-catering','Small Chops','small-chops',2),('events-catering','Event Decor','event-decor',3),
 ('gardening-landscaping','Lawn Care','lawn-care',1),('gardening-landscaping','Landscaping','landscaping',2),
 ('pest-control','Fumigation','fumigation',1),('pest-control','Termite Treatment','termite-treatment',2),
 ('fitness-training','Personal Training','personal-training',1),('fitness-training','Group Classes','group-classes',2),
 ('tutoring','School Subjects','school-subjects',1),('tutoring','Exam Preparation','exam-preparation',2),('tutoring','Languages','languages',3)
) AS v(parent_slug, name, slug, ord)
JOIN public.service_categories p ON p.slug = v.parent_slug;

-- ===== Sample providers (is_sample = true; unverified, unrated) =====
INSERT INTO public.provider_profiles (provider_type, display_name, slug, tagline, bio, primary_category_id, country_id, city_id, neighborhood, service_location_type, travel_fee_minor, accepts_instant, is_sample)
SELECT v.ptype::public.provider_type, v.name, v.slug, v.tagline, v.bio, c.id, ci.country_id, ci.id, v.hood, v.loc::public.service_location_type, v.travel, v.instant, true
FROM (VALUES
 ('business','Zuri Braids Studio','zuri-braids-studio','Neat, long-lasting braids and protective styles','A bright studio in Lekki focused on knotless braids, cornrows and protective styles. Walk in, or book a stylist to come to you.','hair-beauty','lagos','Lekki Phase 1','both',300000,false),
 ('business','Kingsmen Barbers','kingsmen-barbers','Sharp fades and beard grooming in Wuse 2','A calm, well-kept barbershop with experienced barbers. Appointments keep your wait short.','barbers-salons','abuja','Wuse 2','at_provider',NULL,false),
 ('business','Calm House Spa','calm-house-spa','Massage and facials in a quiet Ikoyi retreat','Unhurried treatments by trained therapists, using quality oils and skincare.','spa-wellness','lagos','Ikoyi','at_provider',NULL,false),
 ('business','Sparkle Home Cleaners','sparkle-home-cleaners','Reliable home and office cleaning teams','Trained cleaners who arrive with their own supplies. Regular, one-off and deep cleaning across the Lagos mainland.','cleaning','lagos','Yaba','at_customer',200000,true),
 ('business','FreshFold Laundry','freshfold-laundry','We collect, clean and deliver within 48 hours','Wash and fold, ironing and dry cleaning with doorstep pickup and delivery across Port Harcourt.','laundry-dry-cleaning','port-harcourt','GRA Phase 2','pickup_delivery',150000,false),
 ('individual','Emeka Okafor Plumbing','emeka-okafor-plumbing','Leaks, blockages and installations done properly','Over ten years fixing homes and offices in Enugu. Clear pricing before work begins.','plumbing','enugu','Independence Layout','at_customer',150000,true),
 ('individual','Tunde Adebayo Electrical','tunde-adebayo-electrical','Wiring, fault finding and inverter installation','Careful electrical work for homes and shops in Ibadan, from small repairs to full inverter setups.','electrical','ibadan','Bodija','at_customer',150000,true),
 ('business','CoolBreeze AC Services','coolbreeze-ac','AC servicing, gas refill and installation','A team of AC technicians serving homes and offices across Kano.','air-conditioning','kano','Nassarawa GRA','at_customer',200000,true),
 ('business','Shine Bay Auto Spa','shine-bay-auto-spa','Hand wash and detailing, at our bay or your home','Careful hand washing and full interior detailing in Gwarinpa, with a mobile team for home visits.','car-wash-detailing','abuja','Gwarinpa','both',250000,true),
 ('business','Lens and Light Studios','lens-and-light-studios','Portraits, weddings and brand shoots','A studio in Ikeja with a team that also covers events anywhere in Lagos.','photography-videography','lagos','Ikeja GRA','both',500000,false),
 ('business','Ngozi''s Kitchen Events','ngozis-kitchen-events','Party jollof, small chops and full event catering','Home-style Nigerian cooking for parties, weddings and office events in Port Harcourt.','events-catering','port-harcourt','Rumuola','at_customer',NULL,false),
 ('individual','Fit with Kemi','fit-with-kemi','Personal training at home or in studio','Certified trainer offering one-to-one sessions and small group classes on the Island.','fitness-training','lagos','Victoria Island','both',300000,false),
 ('business','SwiftMove Logistics','swiftmove-logistics','Careful home and office moves','Packing, loading and transport with trained movers and covered trucks.','moving','lagos','Surulere','at_customer',NULL,false),
 ('business','GreenThumb Gardens','greenthumb-gardens','Lawn care and landscaping for homes and estates','Regular garden maintenance and new landscape projects around Abuja.','gardening-landscaping','abuja','Maitama','at_customer',200000,false),
 ('business','PestAway Fumigation','pestaway-fumigation','Safe fumigation for homes and offices','Treatments for cockroaches, rodents, bedbugs and termites, with follow-up visits.','pest-control','ibadan','Ring Road','at_customer',150000,false),
 ('individual','BrightMinds Home Tutors','brightminds-home-tutors','Patient home lessons for primary and secondary pupils','Maths, English and science lessons, plus WAEC and JAMB preparation.','tutoring','kano','Bompai','at_customer',100000,false),
 ('individual','HandyFix by Osaze','handyfix-by-osaze','Carpentry, painting and small repairs','A dependable handyman for the jobs around the house you keep postponing.','home-repairs','benin-city','GRA','at_customer',150000,true)
) AS v(ptype, name, slug, tagline, bio, cat_slug, city_slug, hood, loc, travel, instant)
JOIN public.service_categories c ON c.slug = v.cat_slug
JOIN public.cities ci ON ci.slug = v.city_slug;

INSERT INTO public.provider_services (provider_id, category_id, name, description, pricing_model, price_minor, duration_minutes, service_location_type, booking_type, sort_order)
SELECT p.id, c.id, v.name, v.descr, v.model::public.pricing_model, v.price, v.mins, v.loc::public.service_location_type, v.btype::public.booking_type, v.ord
FROM (VALUES
 ('zuri-braids-studio','braids-weaves','Knotless braids (medium)','Waist length, hair extensions not included.','fixed',2500000,300,'both','scheduled',1),
 ('zuri-braids-studio','braids-weaves','Cornrows (all back)','Simple all-back cornrows.','fixed',800000,90,'both','scheduled',2),
 ('zuri-braids-studio','wigs-installations','Frontal wig installation','Includes styling.','fixed',1500000,120,'at_provider','scheduled',3),
 ('zuri-braids-studio','makeup','Bridal makeup','Price depends on location and party size.','quote',NULL,NULL,'both','scheduled',4),
 ('kingsmen-barbers','haircuts','Haircut and fade','Includes wash and finish.','fixed',500000,45,'at_provider','scheduled',1),
 ('kingsmen-barbers','beard-grooming','Beard trim and shape','','fixed',250000,20,'at_provider','scheduled',2),
 ('kingsmen-barbers','hair-colour','Hair dye','Black or custom colour.','starting_from',400000,40,'at_provider','scheduled',3),
 ('calm-house-spa','massage','Swedish massage','Full body, 60 minutes.','fixed',2000000,60,'at_provider','scheduled',1),
 ('calm-house-spa','massage','Deep tissue massage','Full body, 90 minutes.','fixed',3000000,90,'at_provider','scheduled',2),
 ('calm-house-spa','facials','Signature facial','Cleanse, exfoliate, mask and massage.','fixed',1800000,60,'at_provider','scheduled',3),
 ('sparkle-home-cleaners','home-cleaning','Standard home cleaning','Priced per cleaner, per hour.','hourly',350000,NULL,'at_customer','instant',1),
 ('sparkle-home-cleaners','deep-cleaning','Deep cleaning (2-bedroom flat)','Kitchen, bathrooms, floors and windows.','starting_from',3500000,300,'at_customer','scheduled',2),
 ('sparkle-home-cleaners','post-construction-cleaning','Post-construction cleaning','We visit and quote based on the space.','quote',NULL,NULL,'at_customer','scheduled',3),
 ('freshfold-laundry','wash-fold','Wash and fold (per 5kg bag)','Washed, dried and neatly folded.','fixed',450000,NULL,'pickup_delivery','pickup_delivery',1),
 ('freshfold-laundry','ironing','Wash and iron (per item)','','starting_from',50000,NULL,'pickup_delivery','pickup_delivery',2),
 ('freshfold-laundry','dry-cleaning','Dry cleaning: suit (2-piece)','','fixed',400000,NULL,'pickup_delivery','pickup_delivery',3),
 ('freshfold-laundry','dry-cleaning','Dry cleaning: agbada or gown','','starting_from',500000,NULL,'pickup_delivery','pickup_delivery',4),
 ('emeka-okafor-plumbing','leak-repairs','Leak inspection and repair','Parts charged separately.','starting_from',800000,60,'at_customer','instant',1),
 ('emeka-okafor-plumbing','drain-unblocking','Drain or toilet unblocking','','fixed',1000000,60,'at_customer','instant',2),
 ('emeka-okafor-plumbing','fixture-installation','WC, sink or heater installation','Quoted after seeing the job.','quote',NULL,NULL,'at_customer','scheduled',3),
 ('tunde-adebayo-electrical','wiring-repairs','Electrical fault finding','First hour; repairs quoted on site.','fixed',700000,60,'at_customer','instant',1),
 ('tunde-adebayo-electrical','wiring-repairs','Socket or switch replacement','Per point, parts not included.','fixed',200000,30,'at_customer','instant',2),
 ('tunde-adebayo-electrical','inverter-solar','Inverter installation','Depends on system size.','quote',NULL,NULL,'at_customer','scheduled',3),
 ('coolbreeze-ac','ac-servicing','Split AC servicing','Wash and service, per unit.','fixed',800000,60,'at_customer','instant',1),
 ('coolbreeze-ac','ac-repairs','AC gas refill','Per unit, up to 1.5HP.','starting_from',1500000,45,'at_customer','instant',2),
 ('coolbreeze-ac','ac-installation','Split AC installation','Up to 3m of pipe included.','starting_from',2000000,180,'at_customer','scheduled',3),
 ('shine-bay-auto-spa','car-wash','Exterior hand wash','Saloon cars. SUVs cost a little more.','starting_from',300000,30,'at_provider','instant',1),
 ('shine-bay-auto-spa','interior-detailing','Full interior detailing','Seats, carpets, dashboard and roof.','starting_from',2500000,180,'both','scheduled',2),
 ('shine-bay-auto-spa','mobile-car-wash','Mobile wash at your home','We bring water and power.','fixed',600000,45,'at_customer','instant',3),
 ('lens-and-light-studios','portraits','Studio portrait session','One hour, 5 edited photos.','fixed',4000000,60,'at_provider','scheduled',1),
 ('lens-and-light-studios','weddings-events','Event coverage','Priced per hour of coverage.','hourly',5000000,NULL,'at_customer','scheduled',2),
 ('lens-and-light-studios','weddings-events','Wedding photography','Tell us about your day for a quote.','quote',NULL,NULL,'at_customer','scheduled',3),
 ('ngozis-kitchen-events','catering','Party catering','Priced per guest. Minimum 30 guests.','starting_from',600000,NULL,'at_customer','scheduled',1),
 ('ngozis-kitchen-events','small-chops','Small chops platter (serves 20)','Puff puff, samosa, spring rolls and gizzard.','fixed',4500000,NULL,'at_customer','scheduled',2),
 ('ngozis-kitchen-events','catering','Wedding catering','Menu tasting and custom quote.','quote',NULL,NULL,'at_customer','scheduled',3),
 ('fit-with-kemi','personal-training','One-to-one training session','','hourly',1000000,NULL,'both','scheduled',1),
 ('fit-with-kemi','group-classes','Small group class','Per person, up to 6 people.','fixed',400000,60,'at_provider','scheduled',2),
 ('swiftmove-logistics','home-moves','Home move within Lagos','Truck and two movers. Price depends on distance and volume.','starting_from',8000000,NULL,'at_customer','scheduled',1),
 ('swiftmove-logistics','packing','Packing service','','hourly',500000,NULL,'at_customer','scheduled',2),
 ('swiftmove-logistics','office-moves','Office relocation','Site visit and written quote.','quote',NULL,NULL,'at_customer','scheduled',3),
 ('greenthumb-gardens','lawn-care','Lawn mowing and trimming','Standard residential compound.','starting_from',1500000,120,'at_customer','scheduled',1),
 ('greenthumb-gardens','landscaping','Landscape design and planting','','quote',NULL,NULL,'at_customer','scheduled',2),
 ('pestaway-fumigation','fumigation','Fumigation (3-bedroom flat)','Cockroaches, ants and mosquitoes.','fixed',2500000,120,'at_customer','scheduled',1),
 ('pestaway-fumigation','termite-treatment','Termite treatment','Inspection first, then a quote.','quote',NULL,NULL,'at_customer','scheduled',2),
 ('brightminds-home-tutors','school-subjects','Primary school home lessons','Per hour, all core subjects.','hourly',300000,NULL,'at_customer','scheduled',1),
 ('brightminds-home-tutors','exam-preparation','WAEC and JAMB preparation','Per hour, maths and sciences.','hourly',500000,NULL,'at_customer','scheduled',2),
 ('handyfix-by-osaze','handyman','Handyman visit','First hour, small repairs and mounting.','fixed',600000,60,'at_customer','instant',1),
 ('handyfix-by-osaze','carpentry','Furniture repair and assembly','','starting_from',800000,NULL,'at_customer','scheduled',2),
 ('handyfix-by-osaze','painting','Room painting','Quoted per room after a visit.','quote',NULL,NULL,'at_customer','scheduled',3)
) AS v(pslug, cat_slug, name, descr, model, price, mins, loc, btype, ord)
JOIN public.provider_profiles p ON p.slug = v.pslug
JOIN public.service_categories c ON c.slug = v.cat_slug;