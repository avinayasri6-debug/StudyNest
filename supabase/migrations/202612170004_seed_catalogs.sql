-- 202612170004_seed_catalogs.sql
-- Idempotent seed of public academic reference catalogs (Universities, Courses, Semesters, GGU Sem 1 Sample Template, Python Modules)
-- Strictly preserves Phase B verification status: sample template subjects remain is_verified = false, is_sample = true.

-- 1. Universities (16 institutions)
INSERT INTO public.universities (id, name, short_name, location, state, institution_type, default_regulation, has_verified_curriculum, has_sample_template, syllabus_note, description, aliases)
VALUES ('ggu', 'Godavari Global University', 'GGU', 'Rajahmundry, Andhra Pradesh', 'Andhra Pradesh', 'State Private University', 'Autonomous College CBCS Scheme (2023 / 2024)', false, true, 'Sample curriculum template available for CSE-AIML (Semester 1). Upload syllabus for official verification.', 'Autonomous multidisciplinary technical university in Andhra Pradesh (formerly GIET campus).', ARRAY['GGU', 'Godavari Global', 'GIET Campus', 'GIET Rajahmundry']::text[])
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.universities (id, name, short_name, location, state, institution_type, default_regulation, has_verified_curriculum, has_sample_template, syllabus_note, description, aliases)
VALUES ('anna_univ', 'Anna University', 'Anna Univ', 'Chennai, Tamil Nadu', 'Tamil Nadu', 'State Technical University & Affiliating Body', 'Anna University Regulation (2021 / 2023)', false, false, 'Upload your college syllabus PDF or configure courses manually.', 'Premier affiliating technical university with 500+ engineering colleges across Tamil Nadu.', ARRAY['Anna Univ', 'AU Chennai', 'CEG', 'MIT Chromepet', 'Anna University Affiliated Colleges']::text[])
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.universities (id, name, short_name, location, state, institution_type, default_regulation, has_verified_curriculum, has_sample_template, syllabus_note, description, aliases)
VALUES ('jntuh', 'Jawaharlal Nehru Technological University Hyderabad (JNTUH)', 'JNTU Hyderabad', 'Hyderabad, Telangana', 'Telangana', 'State Technical University & Affiliating Body', 'JNTU R23 / R24 Curriculum', false, false, 'Upload your college syllabus PDF or configure courses manually.', 'Major technical university affiliating hundreds of engineering colleges across Telangana.', ARRAY['JNTUH', 'JNTU Hyderabad', 'JNTU Telangana', 'JNTU-H']::text[])
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.universities (id, name, short_name, location, state, institution_type, default_regulation, has_verified_curriculum, has_sample_template, syllabus_note, description, aliases)
VALUES ('jntuk', 'Jawaharlal Nehru Technological University Kakinada (JNTUK)', 'JNTU Kakinada', 'Kakinada, Andhra Pradesh', 'Andhra Pradesh', 'State Technical University & Affiliating Body', 'JNTU R23 / R24 Curriculum', false, false, 'Upload your college syllabus PDF or configure courses manually.', 'Apex technical university affiliating engineering colleges across coastal Andhra Pradesh.', ARRAY['JNTUK', 'JNTU Kakinada', 'JNTU AP', 'JNTU-K']::text[])
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.universities (id, name, short_name, location, state, institution_type, default_regulation, has_verified_curriculum, has_sample_template, syllabus_note, description, aliases)
VALUES ('vtu', 'Visvesvaraya Technological University (VTU Belagavi)', 'VTU Belagavi', 'Belagavi, Karnataka', 'Karnataka', 'State Technical University & Affiliating Body', 'VTU NEP 2020 / 2024 Framework', false, false, 'Upload your college syllabus PDF or configure courses manually.', 'Statewide engineering university affiliating 200+ autonomous and affiliated colleges across Karnataka.', ARRAY['VTU', 'VTU Belagavi', 'Visvesvaraya Tech', 'VTU Affiliated Colleges']::text[])
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.universities (id, name, short_name, location, state, institution_type, default_regulation, has_verified_curriculum, has_sample_template, syllabus_note, description, aliases)
VALUES ('ap_affiliated', 'AP Affiliated Engineering Colleges (JNTUK / JNTUA / APSCHE)', 'AP Affiliated Colleges', 'Andhra Pradesh', 'Andhra Pradesh', 'Affiliated / Autonomous Colleges System', 'JNTU R23 / R24 Curriculum', false, false, 'Upload your college syllabus PDF or configure courses manually.', 'Autonomous and non-autonomous engineering colleges affiliated to JNTUK, JNTUA, and APSCHE.', ARRAY['AP Colleges', 'JNTUK Affiliated', 'JNTUA Affiliated', 'APSCHE Engineering', 'AP Autonomous Colleges']::text[])
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.universities (id, name, short_name, location, state, institution_type, default_regulation, has_verified_curriculum, has_sample_template, syllabus_note, description, aliases)
VALUES ('aktu', 'Dr. A.P.J. Abdul Kalam Technical University (AKTU)', 'AKTU', 'Lucknow, Uttar Pradesh', 'Uttar Pradesh', 'State Technical University & Affiliating Body', 'AKTU NEP Scheme', false, false, 'Upload your college syllabus PDF or configure courses manually.', 'Apex technical university affiliating 700+ engineering and technology colleges across Uttar Pradesh.', ARRAY['AKTU', 'UPTU', 'Abdul Kalam Technical University', 'AKTU Affiliated Colleges']::text[])
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.universities (id, name, short_name, location, state, institution_type, default_regulation, has_verified_curriculum, has_sample_template, syllabus_note, description, aliases)
VALUES ('mumbai_univ', 'University of Mumbai (Mumbai University)', 'Mumbai University', 'Mumbai, Maharashtra', 'Maharashtra', 'State University & Affiliating Body', 'Autonomous College CBCS Scheme (2023 / 2024)', false, false, 'Upload your college syllabus PDF or configure courses manually.', 'Premier university affiliating leading engineering colleges across Mumbai and Konkan region.', ARRAY['MU', 'Mumbai University', 'University of Mumbai', 'VJTI Affiliated', 'SPIT Affiliated']::text[])
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.universities (id, name, short_name, location, state, institution_type, default_regulation, has_verified_curriculum, has_sample_template, syllabus_note, description, aliases)
VALUES ('sppu', 'Savitribai Phule Pune University (SPPU / Pune University)', 'SPPU', 'Pune, Maharashtra', 'Maharashtra', 'State University & Affiliating Body', 'Autonomous College CBCS Scheme (2023 / 2024)', false, false, 'Upload your college syllabus PDF or configure courses manually.', 'Apex university affiliating top engineering colleges across Pune, Ahmednagar, and Nashik.', ARRAY['SPPU', 'Pune University', 'Unipune', 'Savitribai Phule Pune']::text[])
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.universities (id, name, short_name, location, state, institution_type, default_regulation, has_verified_curriculum, has_sample_template, syllabus_note, description, aliases)
VALUES ('ktu', 'APJ Abdul Kalam Technological University (KTU Kerala)', 'KTU Kerala', 'Thiruvananthapuram, Kerala', 'Kerala', 'State Technical University', 'AICTE 2024 Model Curriculum', false, false, 'Upload your college syllabus PDF or configure courses manually.', 'State technical university affiliating all government and private engineering colleges in Kerala.', ARRAY['KTU', 'Kerala Technological University', 'KTU Kerala', 'APJAKTU']::text[])
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.universities (id, name, short_name, location, state, institution_type, default_regulation, has_verified_curriculum, has_sample_template, syllabus_note, description, aliases)
VALUES ('makaut', 'Maulana Abul Kalam Azad University of Technology (MAKAUT WB)', 'MAKAUT', 'Kolkata, West Bengal', 'West Bengal', 'State Technical University & Affiliating Body', 'AICTE 2024 Model Curriculum', false, false, 'Upload your college syllabus PDF or configure courses manually.', 'State university administering engineering and technology institutions across West Bengal.', ARRAY['MAKAUT', 'WBUT', 'West Bengal University of Technology']::text[])
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.universities (id, name, short_name, location, state, institution_type, default_regulation, has_verified_curriculum, has_sample_template, syllabus_note, description, aliases)
VALUES ('iits', 'Indian Institutes of Technology (IITs)', 'IIT System', 'Pan-India', 'National', 'Institutes of National Importance', 'IIT / NIT Flexible Credit System', false, false, 'Upload your department course handout / syllabus PDF or add courses manually.', 'IIT Madras, IIT Bombay, IIT Delhi, IIT Kharagpur, IIT Kanpur, IIT Roorkee, IIT Guwahati, IIT Hyderabad, and other IITs.', ARRAY['IIT', 'IITs', 'IIT Madras', 'IIT Bombay', 'IIT Delhi', 'IIT Kharagpur', 'IIT Kanpur', 'IIT Roorkee', 'IIT Hyderabad']::text[])
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.universities (id, name, short_name, location, state, institution_type, default_regulation, has_verified_curriculum, has_sample_template, syllabus_note, description, aliases)
VALUES ('nits', 'National Institutes of Technology (NITs)', 'NIT System', 'Pan-India', 'National', 'Institutes of National Importance', 'IIT / NIT Flexible Credit System', false, false, 'Upload your institute syllabus PDF or add courses manually.', 'NIT Trichy, NIT Surathkal, NIT Warangal, NIT Rourkela, NIT Calicut, VNIT Nagpur, and other National Institutes of Technology.', ARRAY['NIT', 'NITs', 'NIT Trichy', 'NIT Surathkal', 'NIT Warangal', 'NIT Rourkela', 'NIT Calicut', 'VNIT']::text[])
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.universities (id, name, short_name, location, state, institution_type, default_regulation, has_verified_curriculum, has_sample_template, syllabus_note, description, aliases)
VALUES ('iiits', 'Indian Institutes of Information Technology (IIITs)', 'IIIT System', 'Pan-India', 'National', 'Institutes of National Importance', 'IIT / NIT Flexible Credit System', false, false, 'Upload your institute curriculum or add courses manually.', 'IIIT Hyderabad, IIIT Bangalore, IIIT Allahabad, IIIT Delhi, and other IIITs.', ARRAY['IIIT', 'IIITs', 'IIIT Hyderabad', 'IIIT Bangalore', 'IIIT Delhi']::text[])
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.universities (id, name, short_name, location, state, institution_type, default_regulation, has_verified_curriculum, has_sample_template, syllabus_note, description, aliases)
VALUES ('bits', 'BITS Pilani (Pilani, Goa, Hyderabad Campuses)', 'BITS Pilani', 'Pilani / Goa / Hyderabad', 'National', 'Deemed to be University / Institute of Eminence', 'Autonomous College CBCS Scheme (2023 / 2024)', false, false, 'Upload your BITS course handout / syllabus PDF or configure courses manually.', 'Birla Institute of Technology and Science, Pilani.', ARRAY['BITS', 'BITS Pilani', 'BITS Goa', 'BITS Hyderabad']::text[])
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.universities (id, name, short_name, location, state, institution_type, default_regulation, has_verified_curriculum, has_sample_template, syllabus_note, description, aliases)
VALUES ('autonomous_generic', 'Autonomous Engineering College (UGC / AICTE Autonomous)', 'Autonomous College', 'Pan-India', 'General', 'Autonomous Engineering Institution', 'Autonomous College CBCS Scheme (2023 / 2024)', false, false, 'Upload your college academic regulation and syllabus PDF.', 'Autonomous engineering college with independent curriculum and examination board.', ARRAY['Autonomous', 'Autonomous College', 'UGC Autonomous', 'Autonomous Institute']::text[])
ON CONFLICT (id) DO NOTHING;

-- 2. Reference Courses (GGU CSE-AIML + standard engineering branch tracks)
INSERT INTO public.courses (id, university_id, degree_code, branch_id, branch_name, regulation, total_semesters)
VALUES ('ggu-btech-cse-aiml', 'ggu', 'B.Tech', 'cse-aiml', 'CSE - Artificial Intelligence & Machine Learning', 'Autonomous College CBCS Scheme (2023 / 2024)', 8)
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.courses (id, university_id, degree_code, branch_id, branch_name, regulation, total_semesters)
VALUES ('std-btech-cse', NULL, 'B.Tech', 'cse', 'Computer Science and Engineering', 'AICTE 2024 Model Curriculum', 8)
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.courses (id, university_id, degree_code, branch_id, branch_name, regulation, total_semesters)
VALUES ('std-btech-it', NULL, 'B.Tech', 'it', 'Information Technology', 'AICTE 2024 Model Curriculum', 8)
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.courses (id, university_id, degree_code, branch_id, branch_name, regulation, total_semesters)
VALUES ('std-btech-aiml', NULL, 'B.Tech', 'aiml', 'Artificial Intelligence and Machine Learning', 'AICTE 2024 Model Curriculum', 8)
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.courses (id, university_id, degree_code, branch_id, branch_name, regulation, total_semesters)
VALUES ('std-btech-ds', NULL, 'B.Tech', 'ds', 'Data Science', 'AICTE 2024 Model Curriculum', 8)
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.courses (id, university_id, degree_code, branch_id, branch_name, regulation, total_semesters)
VALUES ('std-btech-ece', NULL, 'B.Tech', 'ece', 'Electronics and Communication Engineering', 'AICTE 2024 Model Curriculum', 8)
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.courses (id, university_id, degree_code, branch_id, branch_name, regulation, total_semesters)
VALUES ('std-btech-eee', NULL, 'B.Tech', 'eee', 'Electrical and Electronics Engineering', 'AICTE 2024 Model Curriculum', 8)
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.courses (id, university_id, degree_code, branch_id, branch_name, regulation, total_semesters)
VALUES ('std-btech-me', NULL, 'B.Tech', 'me', 'Mechanical Engineering', 'AICTE 2024 Model Curriculum', 8)
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.courses (id, university_id, degree_code, branch_id, branch_name, regulation, total_semesters)
VALUES ('std-btech-civil', NULL, 'B.Tech', 'civil', 'Civil Engineering', 'AICTE 2024 Model Curriculum', 8)
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.courses (id, university_id, degree_code, branch_id, branch_name, regulation, total_semesters)
VALUES ('std-btech-che', NULL, 'B.Tech', 'che', 'Chemical Engineering', 'AICTE 2024 Model Curriculum', 8)
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.courses (id, university_id, degree_code, branch_id, branch_name, regulation, total_semesters)
VALUES ('std-btech-bt', NULL, 'B.Tech', 'bt', 'Biotechnology', 'AICTE 2024 Model Curriculum', 8)
ON CONFLICT (id) DO NOTHING;

-- 3. Semesters for GGU CSE-AIML & Standard Tracks
INSERT INTO public.semesters (course_id, semester_number, label, academic_year)
VALUES ('ggu-btech-cse-aiml', 1, 'Semester 1', 'First Year')
ON CONFLICT (course_id, semester_number) DO NOTHING;
INSERT INTO public.semesters (course_id, semester_number, label, academic_year)
VALUES ('ggu-btech-cse-aiml', 2, 'Semester 2', 'First Year')
ON CONFLICT (course_id, semester_number) DO NOTHING;
INSERT INTO public.semesters (course_id, semester_number, label, academic_year)
VALUES ('ggu-btech-cse-aiml', 3, 'Semester 3', 'Second Year')
ON CONFLICT (course_id, semester_number) DO NOTHING;
INSERT INTO public.semesters (course_id, semester_number, label, academic_year)
VALUES ('ggu-btech-cse-aiml', 4, 'Semester 4', 'Second Year')
ON CONFLICT (course_id, semester_number) DO NOTHING;
INSERT INTO public.semesters (course_id, semester_number, label, academic_year)
VALUES ('ggu-btech-cse-aiml', 5, 'Semester 5', 'Third Year')
ON CONFLICT (course_id, semester_number) DO NOTHING;
INSERT INTO public.semesters (course_id, semester_number, label, academic_year)
VALUES ('ggu-btech-cse-aiml', 6, 'Semester 6', 'Third Year')
ON CONFLICT (course_id, semester_number) DO NOTHING;
INSERT INTO public.semesters (course_id, semester_number, label, academic_year)
VALUES ('ggu-btech-cse-aiml', 7, 'Semester 7', 'Final Year')
ON CONFLICT (course_id, semester_number) DO NOTHING;
INSERT INTO public.semesters (course_id, semester_number, label, academic_year)
VALUES ('ggu-btech-cse-aiml', 8, 'Semester 8', 'Final Year')
ON CONFLICT (course_id, semester_number) DO NOTHING;

-- 4. GGU CSE-AIML Semester 1 Sample Template Subjects (7 subjects, 24 units, 96 topics)
DO $$
DECLARE
  v_sem_id uuid;
  v_sub_id uuid;
  v_unit_id uuid;
BEGIN
  SELECT id INTO v_sem_id FROM public.semesters WHERE course_id = 'ggu-btech-cse-aiml' AND semester_number = 1 LIMIT 1;
  INSERT INTO public.subjects (
    legacy_key, owner_id, university_id, course_id, semester_id, semester_number, branch_id,
    code, title, short_name, department, category, credits, color, badge_text, weekly_hours,
    description, source_type, is_verified, is_sample, template_name, important_questions
  ) VALUES (
    'math101', NULL, 'ggu', 'ggu-btech-cse-aiml', v_sem_id, 1, 'cse-aiml',
    'MATH 101', 'Linear Algebra and Calculus', 'Linear Algebra', 'Mathematics & Computing', 'Core Engineering Mathematics', 4, '#3B6E52', 'Core Foundation', '4 hrs/week',
    'Vector spaces, matrix decompositions, eigenvalues, multivariable calculus, and ordinary differential equations applied to physical engineering systems.', 'sample_template', false, true, 'Godavari Global University · CSE-AIML Sample Template (Semester 1)', '[{"id":"iq-math-1","question":"State and prove the Cayley-Hamilton Theorem for a 2x2 matrix.","answer":"Every square matrix satisfies its own characteristic equation: det(A - λI) = 0. Substituting A in place of λ yields the zero matrix: A² - tr(A)A + det(A)I = O."},{"id":"iq-math-2","question":"What are the conditions for a square matrix A to be diagonalizable?","answer":"Matrix A of size n×n is diagonalizable if and only if it possesses n linearly independent eigenvectors. A symmetric real matrix is always orthogonally diagonalizable."},{"id":"iq-math-3","question":"Explain how Lagrange Multipliers are used to find constrained extrema.","answer":"To find extrema of f(x, y) subject to g(x, y) = 0, form the auxiliary function L(x, y, λ) = f(x, y) - λg(x, y), and set partial derivatives ∇f = λ∇g and g(x, y) = 0."}]'::jsonb
  )
  ON CONFLICT (owner_id, legacy_key) DO NOTHING;
  SELECT id INTO v_sub_id FROM public.subjects WHERE legacy_key = 'math101' AND owner_id IS NULL LIMIT 1;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 1, 'Matrices and Linear Systems (Sample Unit)', 1)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 1 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('math-u1-t1', v_sub_id, v_unit_id, NULL, 'Rank of a Matrix and Echelon Forms', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('math-u1-t2', v_sub_id, v_unit_id, NULL, 'System of Linear Equations: Gauss Elimination', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('math-u1-t3', v_sub_id, v_unit_id, NULL, 'Gauss-Jordan Elimination & Matrix Inversion', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('math-u1-t4', v_sub_id, v_unit_id, NULL, 'Consistency and Solution Spaces', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 2, 'Eigenvalues and Diagonalization (Sample Unit)', 2)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 2 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('math-u2-t1', v_sub_id, v_unit_id, NULL, 'Characteristic Equations and Eigenvalues', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('math-u2-t2', v_sub_id, v_unit_id, NULL, 'Eigenvectors and Algebraic/Geometric Multiplicity', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('math-u2-t3', v_sub_id, v_unit_id, NULL, 'Cayley-Hamilton Theorem & Matrix Powers', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('math-u2-t4', v_sub_id, v_unit_id, NULL, 'Diagonalization of Symmetric Matrices', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 3, 'Differential Calculus of Several Variables (Sample Unit)', 3)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 3 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('math-u3-t1', v_sub_id, v_unit_id, NULL, 'Partial Derivatives and Total Differentials', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('math-u3-t2', v_sub_id, v_unit_id, NULL, 'Jacobians and Functional Dependence', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('math-u3-t3', v_sub_id, v_unit_id, NULL, 'Taylor Series for Functions of Two Variables', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('math-u3-t4', v_sub_id, v_unit_id, NULL, 'Maxima and Minima: Lagrange Multipliers', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 4, 'Integral Calculus and Applications (Sample Unit)', 4)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 4 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('math-u4-t1', v_sub_id, v_unit_id, NULL, 'Double Integrals in Cartesian and Polar Coordinates', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('math-u4-t2', v_sub_id, v_unit_id, NULL, 'Change of Order of Integration', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('math-u4-t3', v_sub_id, v_unit_id, NULL, 'Triple Integrals and Volume Calculations', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('math-u4-t4', v_sub_id, v_unit_id, NULL, 'Beta and Gamma Functions and Properties', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subjects (
    legacy_key, owner_id, university_id, course_id, semester_id, semester_number, branch_id,
    code, title, short_name, department, category, credits, color, badge_text, weekly_hours,
    description, source_type, is_verified, is_sample, template_name, important_questions
  ) VALUES (
    'phy101', NULL, 'ggu', 'ggu-btech-cse-aiml', v_sem_id, 1, 'cse-aiml',
    'PHY 101', 'Engineering Physics', 'Physics', 'Applied Sciences', 'Basic Sciences', 4, '#4B6B58', 'Theory & Lab', '4 hrs/week',
    'Principles of wave optics, quantum mechanics, laser resonators, optical fibers, and semiconductor devices for modern electronic and optical systems.', 'sample_template', false, true, 'Godavari Global University · CSE-AIML Sample Template (Semester 1)', '[{"id":"iq-phy-1","question":"Derive the expression for Numerical Aperture of a step-index optical fiber.","answer":"NA = sin(θ_a) = √(n₁² - n₂²), where n₁ is core refractive index, n₂ is cladding refractive index, and θ_a is the acceptance angle in air."},{"id":"iq-phy-2","question":"Differentiate between Spontaneous and Stimulated Emission.","answer":"Spontaneous emission occurs randomly without external photons, producing incoherent light. Stimulated emission is triggered by an incident photon of matching energy, producing coherent, monochromatic, and in-phase light."},{"id":"iq-phy-3","question":"Derive the energy eigenvalues for a particle in a 1D infinite potential well.","answer":"E_n = (n² h²) / (8 m L²) where n = 1, 2, 3... demonstrating that energy inside a quantum confinement is quantized."}]'::jsonb
  )
  ON CONFLICT (owner_id, legacy_key) DO NOTHING;
  SELECT id INTO v_sub_id FROM public.subjects WHERE legacy_key = 'phy101' AND owner_id IS NULL LIMIT 1;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 1, 'Wave Optics & Interference (Sample Unit)', 1)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 1 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('phy-u1-t1', v_sub_id, v_unit_id, NULL, 'Coherence and Conditions for Sustainable Interference', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('phy-u1-t2', v_sub_id, v_unit_id, NULL, 'Interference in Thin Films (Reflected & Transmitted)', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('phy-u1-t3', v_sub_id, v_unit_id, NULL, 'Newton Rings: Experimental Setup and Wavelength Determination', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('phy-u1-t4', v_sub_id, v_unit_id, NULL, 'Diffraction: Fraunhofer Single Slit and Circular Aperture', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 2, 'Lasers and Optical Resonators (Sample Unit)', 2)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 2 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('phy-u2-t1', v_sub_id, v_unit_id, NULL, 'Spontaneous and Stimulated Emission: Einstein Coefficients', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('phy-u2-t2', v_sub_id, v_unit_id, NULL, 'Population Inversion and Pumping Mechanisms', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('phy-u2-t3', v_sub_id, v_unit_id, NULL, 'Ruby Laser Construction and Working Cycle', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('phy-u2-t4', v_sub_id, v_unit_id, NULL, 'Helium-Neon (He-Ne) Gas Laser and Engineering Applications', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 3, 'Fiber Optics & Telecommunication (Sample Unit)', 3)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 3 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('phy-u3-t1', v_sub_id, v_unit_id, NULL, 'Total Internal Reflection and Optical Waveguides', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('phy-u3-t2', v_sub_id, v_unit_id, NULL, 'Acceptance Angle and Numerical Aperture (NA) Derivation', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('phy-u3-t3', v_sub_id, v_unit_id, NULL, 'Step-Index vs Graded-Index Optical Fibers', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('phy-u3-t4', v_sub_id, v_unit_id, NULL, 'Attenuation and Dispersion Mechanisms in Fibers', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 4, 'Introductory Quantum Mechanics (Sample Unit)', 4)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 4 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('phy-u4-t1', v_sub_id, v_unit_id, NULL, 'De Broglie Hypothesis and Matter Waves', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('phy-u4-t2', v_sub_id, v_unit_id, NULL, 'Heisenberg Uncertainty Principle and Significance', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('phy-u4-t3', v_sub_id, v_unit_id, NULL, 'Time-Independent Schrödinger Wave Equation', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('phy-u4-t4', v_sub_id, v_unit_id, NULL, 'Particle Trapped in a 1D Infinite Potential Well', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subjects (
    legacy_key, owner_id, university_id, course_id, semester_id, semester_number, branch_id,
    code, title, short_name, department, category, credits, color, badge_text, weekly_hours,
    description, source_type, is_verified, is_sample, template_name, important_questions
  ) VALUES (
    'cse101', NULL, 'ggu', 'ggu-btech-cse-aiml', v_sem_id, 1, 'cse-aiml',
    'CSE 101', 'Problem Solving and Programming in Python', 'Python Programming', 'Computer Science & Engineering', 'Computing Foundation', 4, '#284E3A', 'Python Academy Track', '4 hrs/week + Lab',
    'Algorithmic thinking, control structures, functions, procedural modularity, data structures (lists, tuples, dicts, sets), file I/O, and introductory object-oriented design.', 'sample_template', false, true, 'Godavari Global University · CSE-AIML Sample Template (Semester 1)', '[{"id":"iq-cse-1","question":"Explain the difference between mutable and immutable data types in Python.","answer":"Mutable objects (lists, dictionaries, sets) can be modified in-place after creation without changing their memory ID. Immutable objects (integers, floats, strings, tuples) cannot be altered once instantiated; operations return a new object."},{"id":"iq-cse-2","question":"Write a recursive Python function to compute the factorial of a positive integer.","answer":"def factorial(n):\n    if n <= 1:\n        return 1\n    return n * factorial(n - 1)"},{"id":"iq-cse-3","question":"Why is the \"with open(...) as file:\" construct preferred for file operations?","answer":"The context manager ensures that the file descriptor is cleanly closed automatically upon exiting the block, even if an unexpected exception occurs."}]'::jsonb
  )
  ON CONFLICT (owner_id, legacy_key) DO NOTHING;
  SELECT id INTO v_sub_id FROM public.subjects WHERE legacy_key = 'cse101' AND owner_id IS NULL LIMIT 1;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 1, 'Algorithmic Basics & Core Syntax (Sample Unit)', 1)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 1 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('cse-u1-t1', v_sub_id, v_unit_id, NULL, 'Algorithms, Pseudocode, and Flowchart Representations', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('cse-u1-t2', v_sub_id, v_unit_id, NULL, 'Python Interactive Shell and Script Execution', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('cse-u1-t3', v_sub_id, v_unit_id, NULL, 'Variables, Dynamic Typing, and Reserved Keywords', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('cse-u1-t4', v_sub_id, v_unit_id, NULL, 'Arithmetic, Relational, and Logical Operators', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 2, 'Control Flow and Functions (Sample Unit)', 2)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 2 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('cse-u2-t1', v_sub_id, v_unit_id, NULL, 'Conditional Decision Branches (if, elif, else)', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('cse-u2-t2', v_sub_id, v_unit_id, NULL, 'Iteration with while and for Loops', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('cse-u2-t3', v_sub_id, v_unit_id, NULL, 'Function Definitions, Scope, and Parameter Passing', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('cse-u2-t4', v_sub_id, v_unit_id, NULL, 'Recursive Functions and Stack Frame Trace', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 3, 'Compound Data Structures (Sample Unit)', 3)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 3 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('cse-u3-t1', v_sub_id, v_unit_id, NULL, 'Lists: Indexing, Slicing, and Built-in Methods', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('cse-u3-t2', v_sub_id, v_unit_id, NULL, 'Tuples and Immutability Semantics', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('cse-u3-t3', v_sub_id, v_unit_id, NULL, 'Dictionaries: Key-Value Pairs and Hash Maps', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('cse-u3-t4', v_sub_id, v_unit_id, NULL, 'Sets: Mathematical Set Operations & Uniqueness', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 4, 'Strings, File I/O & OOP (Sample Unit)', 4)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 4 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('cse-u4-t1', v_sub_id, v_unit_id, NULL, 'String Formatting, Methods, and Text Parsing', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('cse-u4-t2', v_sub_id, v_unit_id, NULL, 'Reading and Writing Text Files using Context Managers', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('cse-u4-t3', v_sub_id, v_unit_id, NULL, 'Exception Handling with try, except, finally', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('cse-u4-t4', v_sub_id, v_unit_id, NULL, 'Classes, Objects, Constructors (__init__), and Methods', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subjects (
    legacy_key, owner_id, university_id, course_id, semester_id, semester_number, branch_id,
    code, title, short_name, department, category, credits, color, badge_text, weekly_hours,
    description, source_type, is_verified, is_sample, template_name, important_questions
  ) VALUES (
    'ece101', NULL, 'ggu', 'ggu-btech-cse-aiml', v_sem_id, 1, 'cse-aiml',
    'ECE 101', 'Fundamentals of Digital Electronics', 'Digital Electronics', 'Electronics & Communication', 'Core Engineering', 3, '#52796F', 'Hardware Foundation', '3 hrs/week',
    'Binary number systems, Boolean algebra, logic minimization (K-maps), combinational logic (adders, multiplexers, decoders), and sequential circuits (latches, flip-flops).', 'sample_template', false, true, 'Godavari Global University · CSE-AIML Sample Template (Semester 1)', '[{"id":"iq-ece-1","question":"Why are NAND and NOR gates termed Universal Gates?","answer":"Any arbitrary Boolean function or fundamental gate (AND, OR, NOT) can be synthesized exclusively using either only NAND gates or only NOR gates."},{"id":"iq-ece-2","question":"Explain the Race-Around condition in JK flip-flops and how Master-Slave resolves it.","answer":"When J=1, K=1 and clock pulse width tp > propagation delay tg, the output toggles multiple times uncontrollably within a single clock pulse. The Master-Slave arrangement splits triggering between clock high and clock low edges, preventing multiple toggling."},{"id":"iq-ece-3","question":"Design a Full Adder using two Half Adders and an OR gate.","answer":"Sum = A ⊕ B ⊕ Cin (from two XOR stages). Carry = (A · B) + ((A ⊕ B) · Cin) using two AND gates fed into an OR gate."}]'::jsonb
  )
  ON CONFLICT (owner_id, legacy_key) DO NOTHING;
  SELECT id INTO v_sub_id FROM public.subjects WHERE legacy_key = 'ece101' AND owner_id IS NULL LIMIT 1;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 1, 'Number Systems & Boolean Algebra (Sample Unit)', 1)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 1 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('ece-u1-t1', v_sub_id, v_unit_id, NULL, 'Binary, Octal, Decimal, and Hexadecimal Conversions', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('ece-u1-t2', v_sub_id, v_unit_id, NULL, 'Signed Binary Representations: 1s and 2s Complement', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('ece-u1-t3', v_sub_id, v_unit_id, NULL, 'Fundamental Logic Gates and Universal Gates (NAND/NOR)', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('ece-u1-t4', v_sub_id, v_unit_id, NULL, 'Boolean Theorems and De Morgan Laws', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 2, 'Gate-Level Minimization (Sample Unit)', 2)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 2 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('ece-u2-t1', v_sub_id, v_unit_id, NULL, 'Standard Forms: Sum of Products (SOP) and POS', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('ece-u2-t2', v_sub_id, v_unit_id, NULL, 'Karnaugh Maps: 2, 3, and 4 Variables', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('ece-u2-t3', v_sub_id, v_unit_id, NULL, 'Don’t Care Conditions in K-Map Simplification', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('ece-u2-t4', v_sub_id, v_unit_id, NULL, 'Two-Level NAND and NOR Implementations', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 3, 'Combinational Logic Circuits (Sample Unit)', 3)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 3 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('ece-u3-t1', v_sub_id, v_unit_id, NULL, 'Half Adder, Full Adder, and Half/Full Subtractor', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('ece-u3-t2', v_sub_id, v_unit_id, NULL, '4-bit Binary Parallel Ripple Carry Adder', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('ece-u3-t3', v_sub_id, v_unit_id, NULL, 'Multiplexers (4:1, 8:1) and Demultiplexers', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('ece-u3-t4', v_sub_id, v_unit_id, NULL, 'Decoders (3:8), Encoders, and Priority Encoders', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 4, 'Sequential Logic & Flip-Flops (Sample Unit)', 4)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 4 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('ece-u4-t1', v_sub_id, v_unit_id, NULL, 'Latches vs Flip-Flops: Level vs Edge Triggering', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('ece-u4-t2', v_sub_id, v_unit_id, NULL, 'SR, D, JK, and T Flip-Flops and Truth Tables', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('ece-u4-t3', v_sub_id, v_unit_id, NULL, 'Race-Around Condition and Master-Slave JK Flip-Flop', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('ece-u4-t4', v_sub_id, v_unit_id, NULL, 'Introductory 3-bit Synchronous & Asynchronous Counters', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subjects (
    legacy_key, owner_id, university_id, course_id, semester_id, semester_number, branch_id,
    code, title, short_name, department, category, credits, color, badge_text, weekly_hours,
    description, source_type, is_verified, is_sample, template_name, important_questions
  ) VALUES (
    'eng103', NULL, 'ggu', 'ggu-btech-cse-aiml', v_sem_id, 1, 'cse-aiml',
    'ENG 103', 'Digital Skill Workshop', 'Digital Skills', 'Interdisciplinary Engineering', 'Practical Laboratory', 2, '#658B6F', 'Practical Lab', '3 hrs/week Lab',
    'Essential developer toolchain: Git version control, command-line UNIX tools, Markdown documentation, cloud IDE workflows, collaborative software repositories.', 'sample_template', false, true, 'Godavari Global University · CSE-AIML Sample Template (Semester 1)', '[{"id":"iq-ds-1","question":"Explain the difference between \"git merge\" and \"git rebase\".","answer":"Merge creates a new commit joining two histories together preserving original commit history. Rebase rewrites commit history by moving base branch commits onto the tip of another branch for a linear project timeline."},{"id":"iq-ds-2","question":"What is the purpose of the git staging area (index)?","answer":"The staging area allows developers to selectively review, organize, and craft modular, atomic commits before permanently recording them into the repository history."}]'::jsonb
  )
  ON CONFLICT (owner_id, legacy_key) DO NOTHING;
  SELECT id INTO v_sub_id FROM public.subjects WHERE legacy_key = 'eng103' AND owner_id IS NULL LIMIT 1;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 1, 'Command-Line Tools & Shell Environments (Sample Unit)', 1)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 1 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng103-u1-t1', v_sub_id, v_unit_id, NULL, 'UNIX/Linux Directory Hierarchy and Navigation', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng103-u1-t2', v_sub_id, v_unit_id, NULL, 'File Operations (cp, mv, rm, touch, mkdir)', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng103-u1-t3', v_sub_id, v_unit_id, NULL, 'Input/Output Redirection and Shell Pipelines', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng103-u1-t4', v_sub_id, v_unit_id, NULL, 'Permissions (chmod, chown) and Process Viewing', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 2, 'Version Control with Git (Sample Unit)', 2)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 2 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng103-u2-t1', v_sub_id, v_unit_id, NULL, 'Repository Initialization, Staging, and Commits', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng103-u2-t2', v_sub_id, v_unit_id, NULL, 'Branching, Switching, and Merge Workflows', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng103-u2-t3', v_sub_id, v_unit_id, NULL, 'Remote Repositories: Push, Pull, and Fetch', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng103-u2-t4', v_sub_id, v_unit_id, NULL, 'Merge Conflicts Resolution and Git Log History', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 3, 'Technical Documentation & Markdown (Sample Unit)', 3)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 3 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng103-u3-t1', v_sub_id, v_unit_id, NULL, 'Markdown Syntax: Headings, Code Blocks, and Tables', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng103-u3-t2', v_sub_id, v_unit_id, NULL, 'Structuring Open-Source README and Documentation', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng103-u3-t3', v_sub_id, v_unit_id, NULL, 'Static Documentation Tools and Diagram Embedding', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng103-u3-t4', v_sub_id, v_unit_id, NULL, 'Open Source Licensing & Code Collaboration Etiquette', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subjects (
    legacy_key, owner_id, university_id, course_id, semester_id, semester_number, branch_id,
    code, title, short_name, department, category, credits, color, badge_text, weekly_hours,
    description, source_type, is_verified, is_sample, template_name, important_questions
  ) VALUES (
    'eng104', NULL, 'ggu', 'ggu-btech-cse-aiml', v_sem_id, 1, 'cse-aiml',
    'ENG 104', 'Quantitative Aptitude and Reasoning', 'Aptitude & Reasoning', 'Analytical & Cognitive Skills', 'Analytical Foundation', 3, '#416D54', 'Competitive & Analytical', '3 hrs/week',
    'Mental arithmetic, percentages, profit & loss, ratio & proportion, permutations & combinations, probability, data interpretation, and logical syllogisms.', 'sample_template', false, true, 'Godavari Global University · CSE-AIML Sample Template (Semester 1)', '[{"id":"iq-qa-1","question":"If A can complete a work in 12 days and B in 16 days, how many days do they take working together?","answer":"1/Total = 1/12 + 1/16 = (4 + 3)/48 = 7/48. Total time = 48/7 = 6.86 days (6 days 20.5 hours)."},{"id":"iq-qa-2","question":"Two trains running in opposite directions at 45 km/h and 54 km/h cross each other in 12 seconds. If length of first train is 150m, find length of second train.","answer":"Relative speed = 45 + 54 = 99 km/h = 99 * (5/18) = 27.5 m/s. Total distance = 27.5 * 12 = 330 m. Length of second train = 330 - 150 = 180 meters."}]'::jsonb
  )
  ON CONFLICT (owner_id, legacy_key) DO NOTHING;
  SELECT id INTO v_sub_id FROM public.subjects WHERE legacy_key = 'eng104' AND owner_id IS NULL LIMIT 1;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 1, 'Arithmetic Foundations (Sample Unit)', 1)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 1 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng104-u1-t1', v_sub_id, v_unit_id, NULL, 'Number Systems, Divisibility Rules, and LCM/HCF', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng104-u1-t2', v_sub_id, v_unit_id, NULL, 'Percentages, Base Shifts, and Successive Percentage Changes', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng104-u1-t3', v_sub_id, v_unit_id, NULL, 'Profit, Loss, Discount, and Marked Price Equations', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng104-u1-t4', v_sub_id, v_unit_id, NULL, 'Ratios, Proportions, Mixtures, and Alligations', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 2, 'Time, Distance & Work Equations (Sample Unit)', 2)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 2 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng104-u2-t1', v_sub_id, v_unit_id, NULL, 'Time and Work: Unitary Work Efficiency Method', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng104-u2-t2', v_sub_id, v_unit_id, NULL, 'Pipes and Cisterns (Inlet & Outlet Rates)', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng104-u2-t3', v_sub_id, v_unit_id, NULL, 'Time, Speed, Distance, and Relative Speed in Trains', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng104-u2-t4', v_sub_id, v_unit_id, NULL, 'Boats, Streams, and Circular Track Races', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 3, 'Combinatorics & Logical Deduction (Sample Unit)', 3)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 3 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng104-u3-t1', v_sub_id, v_unit_id, NULL, 'Fundamental Counting Principle and Permutations', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng104-u3-t2', v_sub_id, v_unit_id, NULL, 'Combinations and Committee Selection Problems', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng104-u3-t3', v_sub_id, v_unit_id, NULL, 'Classical and Conditional Probability Models', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('eng104-u3-t4', v_sub_id, v_unit_id, NULL, 'Syllogisms, Venn Diagrams, and Data Interpretation', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subjects (
    legacy_key, owner_id, university_id, course_id, semester_id, semester_number, branch_id,
    code, title, short_name, department, category, credits, color, badge_text, weekly_hours,
    description, source_type, is_verified, is_sample, template_name, important_questions
  ) VALUES (
    'hum101', NULL, 'ggu', 'ggu-btech-cse-aiml', v_sem_id, 1, 'cse-aiml',
    'HUM 101', 'English for Technical Communication', 'Technical English', 'Humanities & Social Sciences', 'Professional Communication', 2, '#5C7F67', 'Professional Skills', '2 hrs/week',
    'Engineering report writing, formal technical presentations, executive summarization, research paper structure, professional correspondence, and group discussion etiquette.', 'sample_template', false, true, 'Godavari Global University · CSE-AIML Sample Template (Semester 1)', '[{"id":"iq-hum-1","question":"What are the essential components of an effective Executive Summary in an engineering report?","answer":"1. Problem statement & objectives. 2. Methodology & engineering approach. 3. Key findings & measured results. 4. Concrete recommendations and conclusions."},{"id":"iq-hum-2","question":"Why is precise citation critical in engineering and academic technical papers?","answer":"It attributes intellectual property, allows peers to replicate and verify claims, upholds engineering ethics, and shields projects from copyright and plagiarism disputes."}]'::jsonb
  )
  ON CONFLICT (owner_id, legacy_key) DO NOTHING;
  SELECT id INTO v_sub_id FROM public.subjects WHERE legacy_key = 'hum101' AND owner_id IS NULL LIMIT 1;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 1, 'Technical Writing Architecture (Sample Unit)', 1)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 1 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('hum-u1-t1', v_sub_id, v_unit_id, NULL, 'Structure of Technical Documents: Abstract, Intro, Results', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('hum-u1-t2', v_sub_id, v_unit_id, NULL, 'Clarity, Conciseness, and Eliminating Engineering Jargon', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('hum-u1-t3', v_sub_id, v_unit_id, NULL, 'Passive vs Active Voice in Experimental Manuscripts', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('hum-u1-t4', v_sub_id, v_unit_id, NULL, 'Executive Summaries and Technical Proposal Design', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_units (subject_id, owner_id, unit_number, unit_title, sort_order)
  VALUES (v_sub_id, NULL, 2, 'Professional Presentation & Workplace Skills (Sample Unit)', 2)
  ON CONFLICT (subject_id, owner_id, unit_number) DO NOTHING;
  SELECT id INTO v_unit_id FROM public.subject_units WHERE subject_id = v_sub_id AND owner_id IS NULL AND unit_number = 2 LIMIT 1;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('hum-u2-t1', v_sub_id, v_unit_id, NULL, 'Engineering Project Pitching & Slide Architecture', false, 1)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('hum-u2-t2', v_sub_id, v_unit_id, NULL, 'Formal Email Correspondence and Workplace Etiquette', false, 2)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('hum-u2-t3', v_sub_id, v_unit_id, NULL, 'Academic Integrity, Citation Ethics, and Plagiarism Avoidance', false, 3)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
  INSERT INTO public.subject_topics (legacy_topic_id, subject_id, unit_id, owner_id, name, is_custom, sort_order)
  VALUES ('hum-u2-t4', v_sub_id, v_unit_id, NULL, 'Group Discussion Strategies and Active Listening Dynamics', false, 4)
  ON CONFLICT (owner_id, subject_id, legacy_topic_id) DO NOTHING;
END;
$$;

-- 5. Python Academy Curriculum Modules (15 modules)
INSERT INTO public.python_modules (id, module_number, title, duration)
VALUES ('py-mod-1', 1, 'Introduction to Python', '1.5 hrs')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.python_modules (id, module_number, title, duration)
VALUES ('py-mod-2', 2, 'Variables and Data Types', '2.0 hrs')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.python_modules (id, module_number, title, duration)
VALUES ('py-mod-3', 3, 'Input and Output', '1.5 hrs')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.python_modules (id, module_number, title, duration)
VALUES ('py-mod-4', 4, 'Type Conversion', '1.5 hrs')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.python_modules (id, module_number, title, duration)
VALUES ('py-mod-5', 5, 'Operators', '2.0 hrs')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.python_modules (id, module_number, title, duration)
VALUES ('py-mod-6', 6, 'Conditional Statements', '2.5 hrs')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.python_modules (id, module_number, title, duration)
VALUES ('py-mod-7', 7, 'Loops', '2.5 hrs')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.python_modules (id, module_number, title, duration)
VALUES ('py-mod-8', 8, 'Strings', '2.0 hrs')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.python_modules (id, module_number, title, duration)
VALUES ('py-mod-9', 9, 'Lists, Tuples, Sets and Dictionaries', '3.0 hrs')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.python_modules (id, module_number, title, duration)
VALUES ('py-mod-10', 10, 'Functions', '2.5 hrs')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.python_modules (id, module_number, title, duration)
VALUES ('py-mod-11', 11, 'Modules and Libraries', '2.0 hrs')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.python_modules (id, module_number, title, duration)
VALUES ('py-mod-12', 12, 'Exception Handling', '2.0 hrs')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.python_modules (id, module_number, title, duration)
VALUES ('py-mod-13', 13, 'File Handling', '2.5 hrs')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.python_modules (id, module_number, title, duration)
VALUES ('py-mod-14', 14, 'Object-Oriented Programming', '3.0 hrs')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.python_modules (id, module_number, title, duration)
VALUES ('py-mod-15', 15, 'Problem Solving and Coding Practice', '3.5 hrs')
ON CONFLICT (id) DO NOTHING;
