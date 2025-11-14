SET session_replication_role = replica;

--
-- PostgreSQL database dump
--

-- \restrict Gnmn6u8EEcJxKusEYx6yGMzvXJktKhrsAsIKNa760huBD4DuUq10QaMJj9P4yWR

-- Dumped from database version 17.6
-- Dumped by pg_dump version 17.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: audit_log_entries; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: flow_state; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: users; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: identities; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: instances; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: oauth_clients; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: sessions; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: mfa_amr_claims; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: mfa_factors; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: mfa_challenges; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: oauth_authorizations; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: oauth_consents; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: one_time_tokens; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: refresh_tokens; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: sso_providers; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: saml_providers; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: saml_relay_states; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: sso_domains; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: USERS; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."USERS" ("id", "clerk_user_id", "first_name", "avatar_url", "phone", "metadata", "created_at", "updated_at", "last_name", "email") VALUES
	('370b9885-946d-4201-b723-f8b1ad8763b4', 'user_34rAH1WH7ECJqOlGEbC7u5wPsqo', 'Vitor', 'https://img.clerk.com/eyJ0eXBlIjoiZGVmYXVsdCIsImlpZCI6Imluc18zNDI0ZWltRjh3dkhKR250emNRbFExb0ZwYWkiLCJyaWQiOiJ1c2VyXzM0ckFIMVdIN0VDSnFPbEdFYkM3dTV3UHNxbyIsImluaXRpYWxzIjoiVk8ifQ', NULL, NULL, '2025-11-01 01:40:25.621+00', '2025-11-01 01:40:25.688', 'Ornelas', 'ornelas.dev@gmail.com'),
	('04c5d46b-cdfd-4a37-a16b-145c8d6e6a9b', 'user_35AVFan06rbkC9GsB4iggeCfQBj', 'Gabriel', 'https://img.clerk.com/eyJ0eXBlIjoicHJveHkiLCJzcmMiOiJodHRwczovL2ltYWdlcy5jbGVyay5kZXYvb2F1dGhfZ29vZ2xlL2ltZ18zNUFWRlpNM1pmREhCTEdyZHdxQjlNaEdiZ3UifQ', NULL, NULL, '2025-11-07 21:59:19.466+00', '2025-11-07 21:59:19.491', 'Mesquita', 'gabrielmesquita0503@gmail.com'),
	('ea75ae98-ed89-43de-a4d5-bec132ade8aa', 'user_35D9ZoNKaCTsy3DcXf1IBUmT4eG', 'Oliveira', 'https://img.clerk.com/eyJ0eXBlIjoiZGVmYXVsdCIsImlpZCI6Imluc18zNDI0ZWltRjh3dkhKR250emNRbFExb0ZwYWkiLCJyaWQiOiJ1c2VyXzM1RDlab05LYUNUc3kzRGNYZjFJQlVtVDRlRyIsImluaXRpYWxzIjoiT0cifQ', NULL, NULL, '2025-11-08 20:30:32.792+00', '2025-11-08 20:30:32.81', 'Gabriel', 'gabriel.oiveira@df.estudante.senai.br');


--
-- Data for Name: RESTAURANTS; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."RESTAURANTS" ("id", "clerk_org_id", "owner_id", "name", "slug", "email", "phone", "address", "subscription_status", "subscription_plan", "subscription_ends_at", "trial_ends_at", "settings", "metadata", "is_active", "created_at", "updated_at", "avatar_url") VALUES
	('03815f16-0804-419b-9f63-229d20c2cfd3', 'org_35AVHcGMTdb3A2bPPUUFm1iUnTs', '04c5d46b-cdfd-4a37-a16b-145c8d6e6a9b', 'CAVALO', 'cavalo', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, true, '2025-11-07 21:59:36.692+00', '2025-11-07 21:59:36.692', 'https://img.clerk.com/eyJ0eXBlIjoiZGVmYXVsdCIsImlpZCI6Imluc18zNDI0ZWltRjh3dkhKR250emNRbFExb0ZwYWkiLCJyaWQiOiJvcmdfMzVBVkhjR01UZGIzQTJiUFBVVUZtMWlVblRzIiwiaW5pdGlhbHMiOiJDIn0');


--
-- Data for Name: AUDIT_LOG; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: MENU_CATEGORIES; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: MENU_ITEMS; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: TABLES; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: ORDERS; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: ORDER_ITEMS; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: QR_CODES; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: RESERVATIONS; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: RESTAURANT_MEMBERS; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: USAGE_TRACKING; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: buckets; Type: TABLE DATA; Schema: storage; Owner: supabase_storage_admin
--



--
-- Data for Name: buckets_analytics; Type: TABLE DATA; Schema: storage; Owner: supabase_storage_admin
--



--
-- Data for Name: objects; Type: TABLE DATA; Schema: storage; Owner: supabase_storage_admin
--



--
-- Data for Name: prefixes; Type: TABLE DATA; Schema: storage; Owner: supabase_storage_admin
--



--
-- Data for Name: s3_multipart_uploads; Type: TABLE DATA; Schema: storage; Owner: supabase_storage_admin
--



--
-- Data for Name: s3_multipart_uploads_parts; Type: TABLE DATA; Schema: storage; Owner: supabase_storage_admin
--



--
-- Name: refresh_tokens_id_seq; Type: SEQUENCE SET; Schema: auth; Owner: supabase_auth_admin
--

SELECT pg_catalog.setval('"auth"."refresh_tokens_id_seq"', 1, false);


--
-- Name: AUDIT_LOG_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('"public"."AUDIT_LOG_id_seq"', 1, false);


--
-- PostgreSQL database dump complete
--

-- \unrestrict Gnmn6u8EEcJxKusEYx6yGMzvXJktKhrsAsIKNa760huBD4DuUq10QaMJj9P4yWR

RESET ALL;
