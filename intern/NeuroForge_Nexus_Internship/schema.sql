-- NeuroForge Nexus PostgreSQL schema (Milestones 1-3)
CREATE TABLE users(id SERIAL PRIMARY KEY,name VARCHAR(100) NOT NULL,email VARCHAR(150) UNIQUE NOT NULL,password_hash VARCHAR(100) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK(role IN('Admin','Project Manager','Developer','Tester','DevOps Engineer')),created_at TIMESTAMP DEFAULT NOW());
CREATE TABLE teams(id SERIAL PRIMARY KEY,name VARCHAR(100) UNIQUE NOT NULL);
CREATE TABLE team_members(team_id INT REFERENCES teams(id) ON DELETE CASCADE,user_id INT REFERENCES users(id) ON DELETE CASCADE,PRIMARY KEY(team_id,user_id));
CREATE TABLE projects(id SERIAL PRIMARY KEY,name VARCHAR(100) NOT NULL,description TEXT,repo_url VARCHAR(200),
  team_id INT REFERENCES teams(id) ON DELETE SET NULL,manager_id INT REFERENCES users(id),
  status VARCHAR(12) DEFAULT 'Active' CHECK(status IN('Active','On Hold','Completed')),created_at TIMESTAMP DEFAULT NOW());
CREATE TABLE sprints(id SERIAL PRIMARY KEY,project_id INT REFERENCES projects(id) ON DELETE CASCADE,name VARCHAR(100) NOT NULL,goal TEXT,
  start_date DATE NOT NULL,end_date DATE NOT NULL,status VARCHAR(15) DEFAULT 'ACTIVE' CHECK(status IN('PLANNED','ACTIVE','COMPLETED')),CHECK(end_date>=start_date));
CREATE TABLE tasks(id SERIAL PRIMARY KEY,sprint_id INT NOT NULL REFERENCES sprints(id) ON DELETE CASCADE,title VARCHAR(150) NOT NULL,description TEXT,
  assignee_id INT REFERENCES users(id) ON DELETE SET NULL,priority VARCHAR(10) DEFAULT 'MEDIUM' CHECK(priority IN('LOW','MEDIUM','HIGH','CRITICAL')),
  status VARCHAR(15) DEFAULT 'TODO' CHECK(status IN('TODO','IN_PROGRESS','DONE')),story_points INT DEFAULT 1 CHECK(story_points BETWEEN 1 AND 21),updated_at TIMESTAMP DEFAULT NOW());
CREATE TABLE task_events(id SERIAL PRIMARY KEY,task_id INT REFERENCES tasks(id) ON DELETE CASCADE,topic VARCHAR(50),payload JSONB,created_at TIMESTAMP DEFAULT NOW());
-- Milestone 3
CREATE TABLE pipelines(id SERIAL PRIMARY KEY,project_id INT REFERENCES projects(id) ON DELETE CASCADE,name VARCHAR(100) NOT NULL,repo_url VARCHAR(200),
  engine VARCHAR(20) CHECK(engine IN('Jenkins','GitHub Actions')),status VARCHAR(10) DEFAULT 'Idle');
CREATE TABLE builds(id SERIAL PRIMARY KEY,pipeline_id INT REFERENCES pipelines(id) ON DELETE CASCADE,build_number INT NOT NULL,
  status VARCHAR(10) CHECK(status IN('Running','Success','Failed')),duration_sec INT,commit_sha VARCHAR(40),started_at TIMESTAMP DEFAULT NOW());
CREATE TABLE build_stages(id SERIAL PRIMARY KEY,build_id INT REFERENCES builds(id) ON DELETE CASCADE,stage VARCHAR(10) CHECK(stage IN('Build','Test','Sonar','Docker','Deploy')),status VARCHAR(10));
CREATE TABLE releases(id SERIAL PRIMARY KEY,project_id INT REFERENCES projects(id),version VARCHAR(20) NOT NULL,released_at DATE DEFAULT CURRENT_DATE,status VARCHAR(10));
CREATE TABLE deployments(id SERIAL PRIMARY KEY,release_id INT REFERENCES releases(id),environment VARCHAR(15) CHECK(environment IN('Development','Testing','Production')),
  status VARCHAR(12),duration_sec INT,deployed_at TIMESTAMP DEFAULT NOW());
-- Dashboard queries
SELECT COUNT(*) FILTER(WHERE status='Success')*100.0/NULLIF(COUNT(*),0) AS pipeline_success_rate FROM builds;
SELECT ROUND(AVG(duration_sec)/60.0,1) AS avg_deploy_minutes FROM deployments WHERE status='Success';

-- Milestone 4: release & monitoring
CREATE TABLE release_environments(id SERIAL PRIMARY KEY,name VARCHAR(5) UNIQUE CHECK(name IN('Blue','Green')),version VARCHAR(20),
  state VARCHAR(10) CHECK(state IN('Live','Standby','Checking','Ready','Failed','Empty')));
CREATE TABLE services(id SERIAL PRIMARY KEY,name VARCHAR(60) UNIQUE NOT NULL,status VARCHAR(10) DEFAULT 'Healthy' CHECK(status IN('Healthy','Degraded','Down')));
CREATE TABLE service_metrics(id SERIAL PRIMARY KEY,service_id INT REFERENCES services(id),cpu_pct INT,memory_pct INT,latency_ms INT,sampled_at TIMESTAMP DEFAULT NOW());
CREATE TABLE alerts(id SERIAL PRIMARY KEY,service_id INT REFERENCES services(id),severity VARCHAR(10),message TEXT,
  status VARCHAR(12) DEFAULT 'Firing' CHECK(status IN('Firing','Auto-scaled','Resolved')),raised_at TIMESTAMP DEFAULT NOW());
CREATE TABLE incidents(id SERIAL PRIMARY KEY,service_id INT REFERENCES services(id),started_at TIMESTAMP NOT NULL,resolved_at TIMESTAMP);
CREATE TABLE log_entries(id BIGSERIAL PRIMARY KEY,level VARCHAR(5) CHECK(level IN('INFO','WARN','ERROR')),service VARCHAR(60),message TEXT,logged_at TIMESTAMP DEFAULT NOW());
-- Targets: MTTR (minutes) and uptime over the last 30 days
SELECT ROUND(AVG(EXTRACT(EPOCH FROM resolved_at-started_at)/60)::numeric,1) AS mttr_minutes FROM incidents WHERE resolved_at IS NOT NULL;
SELECT ROUND(100-100.0*COALESCE(SUM(EXTRACT(EPOCH FROM COALESCE(resolved_at,NOW())-started_at)/60),0)/43200,3) AS uptime_pct
FROM incidents WHERE started_at>NOW()-INTERVAL '30 days';
SELECT COUNT(*) AS releases_this_month FROM releases WHERE status='Success' AND date_trunc('month',released_at)=date_trunc('month',CURRENT_DATE);
