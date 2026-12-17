import React, { useMemo, useState } from 'react';
import {
  IconBook,
  IconBookOpen,
  IconCheckCircle,
  IconChevronDown,
  IconChevronRight,
  IconLayers,
  IconSparkles,
  IconUpload,
  IconUser
} from '../components/Icons';
import StudioNavigator from '../components/studio/StudioNavigator';
import {
  getActiveCurriculumSubjects,
  getAllSubjectTopics,
  getCurriculumSourceInfo,
  parseSemesterNumber
} from '../data/curriculumData';
import './LearningStudioView.css';

function SourceBadgeIcon({ type }) {
  if (type === 'verified') return <IconCheckCircle size={12} />;
  if (type === 'sample_template') return <IconSparkles size={12} />;
  if (type === 'imported') return <IconUpload size={12} />;
  return <IconUser size={12} />;
}

export default function LearningStudioView({
  profile,
  completedTopics = {},
  customSubjects = [],
  subjectOverrides = {},
  onNavigate
}) {
  // In-memory selection state for LS-1A foundation
  const [selectedSubjectId, setSelectedSubjectId] = useState(null);
  const [selectedUnitNumber, setSelectedUnitNumber] = useState(null);
  const [selectedTopicId, setSelectedTopicId] = useState(null);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  const semesterLabel = profile?.semester || 'Semester 1';
  const semNum = parseSemesterNumber(semesterLabel);
  const universityName = profile?.college || profile?.university || 'Engineering University';
  const branchName = profile?.branch || 'Computer Science and Engineering';

  // Dynamically resolve active subjects from curriculum resolver
  const activeSubjects = useMemo(() => {
    return getActiveCurriculumSubjects({
      profile,
      university: universityName,
      college: universityName,
      universityId: profile?.universityId || '',
      branchId: profile?.branchId || '',
      branch: branchName,
      semester: semNum,
      customSubjects,
      subjectOverrides
    });
  }, [profile, universityName, branchName, semNum, customSubjects, subjectOverrides]);

  // Resolve effective Subject -> Unit -> Topic safely from activeSubjects
  const effectiveSubject = useMemo(() => {
    if (activeSubjects.length === 0) return null;
    return activeSubjects.find((s) => s.id === selectedSubjectId) || activeSubjects[0];
  }, [activeSubjects, selectedSubjectId]);

  const effectiveUnits = useMemo(() => {
    if (!effectiveSubject) return [];
    if (Array.isArray(effectiveSubject.units)) return effectiveSubject.units;
    return [];
  }, [effectiveSubject]);

  const effectiveUnit = useMemo(() => {
    if (effectiveUnits.length === 0) return null;
    return (
      effectiveUnits.find((u) => u.unitNumber === selectedUnitNumber) ||
      effectiveUnits[0]
    );
  }, [effectiveUnits, selectedUnitNumber]);

  const effectiveTopics = useMemo(() => {
    if (!effectiveUnit) return [];
    return Array.isArray(effectiveUnit.topics) ? effectiveUnit.topics : [];
  }, [effectiveUnit]);

  const effectiveTopic = useMemo(() => {
    if (effectiveTopics.length === 0) return null;
    return effectiveTopics.find((t) => t.id === selectedTopicId) || effectiveTopics[0];
  }, [effectiveTopics, selectedTopicId]);

  // Subject & topic progress metadata
  const sourceInfo = useMemo(
    () => (effectiveSubject ? getCurriculumSourceInfo(effectiveSubject) : null),
    [effectiveSubject]
  );

  const subjectTopicsCount = useMemo(
    () => (effectiveSubject ? getAllSubjectTopics(effectiveSubject).length : 0),
    [effectiveSubject]
  );

  const subjectCompletedList = useMemo(
    () => (effectiveSubject ? completedTopics[effectiveSubject.id] || [] : []),
    [effectiveSubject, completedTopics]
  );

  const isSelectedTopicCompleted = Boolean(
    effectiveTopic && subjectCompletedList.includes(effectiveTopic.id)
  );

  // Selection handlers (in-memory only)
  const handleSelectSubject = (subject) => {
    setSelectedSubjectId(subject.id);
    const firstUnit = Array.isArray(subject.units) && subject.units.length > 0 ? subject.units[0] : null;
    const firstTopic =
      firstUnit && Array.isArray(firstUnit.topics) && firstUnit.topics.length > 0
        ? firstUnit.topics[0]
        : null;
    setSelectedUnitNumber(firstUnit ? firstUnit.unitNumber : null);
    setSelectedTopicId(firstTopic ? firstTopic.id : null);
  };

  const handleSelectUnit = (unit) => {
    setSelectedUnitNumber(unit.unitNumber);
    const firstTopic = Array.isArray(unit.topics) && unit.topics.length > 0 ? unit.topics[0] : null;
    setSelectedTopicId(firstTopic ? firstTopic.id : null);
  };

  const handleSelectTopic = (topic, unit) => {
    if (unit) {
      setSelectedUnitNumber(unit.unitNumber);
    }
    setSelectedTopicId(topic.id);
    setIsMobileNavOpen(false);
  };

  return (
    <div className="learning-studio-page">
      {/* 1. Top Header */}
      <header className="studio-top-header">
        <div>
          <div className="studio-kicker">
            <IconLayers size={14} />
            <span>{universityName} · {branchName}</span>
          </div>
          <h1 className="studio-page-title">Learning Studio</h1>
          <p className="studio-page-subtitle">
            Structured study navigation across your active semester courses, units, and syllabus topics.
          </p>
        </div>

        <div className="studio-header-actions">
          <span className="studio-semester-pill" title="Active academic semester">
            <IconBookOpen size={14} />
            <span>{semesterLabel}</span>
          </span>
          {onNavigate && (
            <button
              type="button"
              className="studio-secondary-btn"
              onClick={() => onNavigate('subjects')}
            >
              <IconBook size={14} />
              <span>My Courses</span>
            </button>
          )}
        </div>
      </header>

      {/* 2. Breadcrumb & Mobile Collapsible Selector Toggle */}
      <div className="studio-breadcrumb-bar">
        <nav className="studio-breadcrumbs" aria-label="Learning Studio Breadcrumb">
          <span className="studio-crumb-item">{semesterLabel}</span>
          {effectiveSubject && (
            <>
              <span className="studio-crumb-sep" aria-hidden="true">
                <IconChevronRight size={14} />
              </span>
              <span className="studio-crumb-item" title={effectiveSubject.title}>
                {effectiveSubject.code}
              </span>
            </>
          )}
          {effectiveUnit && (
            <>
              <span className="studio-crumb-sep" aria-hidden="true">
                <IconChevronRight size={14} />
              </span>
              <span className="studio-crumb-item" title={effectiveUnit.unitTitle}>
                Unit {effectiveUnit.unitNumber}
              </span>
            </>
          )}
          {effectiveTopic && (
            <>
              <span className="studio-crumb-sep" aria-hidden="true">
                <IconChevronRight size={14} />
              </span>
              <span className="studio-crumb-item current" title={effectiveTopic.name}>
                {effectiveTopic.name}
              </span>
            </>
          )}
        </nav>

        {activeSubjects.length > 0 && (
          <button
            type="button"
            className="studio-mobile-nav-toggle"
            aria-expanded={isMobileNavOpen}
            aria-controls="studio-curriculum-navigator"
            onClick={() => setIsMobileNavOpen((prev) => !prev)}
          >
            <IconLayers size={14} />
            <span>{isMobileNavOpen ? 'Hide Syllabus Navigator' : 'Select Subject / Topic'}</span>
            <IconChevronDown size={14} />
          </button>
        )}
      </div>

      {/* 3. Empty State when Active Semester has 0 Subjects */}
      {activeSubjects.length === 0 ? (
        <section className="studio-empty-workspace" aria-label="No subjects configured">
          <div className="studio-empty-icon">
            <IconBook size={38} />
          </div>
          <h2 className="studio-empty-title">
            No Subjects Configured for {semesterLabel}
          </h2>
          <p className="studio-empty-text">
            Sagevanta only displays courses from your verified syllabus, imported PDFs, or manually added subjects.
            Add your courses or upload your official syllabus in My Courses to start navigating topics in Learning Studio.
          </p>
          {onNavigate && (
            <div className="studio-empty-actions">
              <button
                type="button"
                className="studio-primary-btn"
                onClick={() => onNavigate('subjects')}
              >
                <IconBook size={15} />
                <span>Go to My Courses &amp; Upload Syllabus</span>
              </button>
            </div>
          )}
        </section>
      ) : (
        /* 4. Responsive Two-Column Studio Shell */
        <div className="studio-shell-grid">
          <aside
            id="studio-curriculum-navigator"
            className={`studio-navigator-wrap ${isMobileNavOpen ? 'open' : ''}`}
          >
            <StudioNavigator
              semesterLabel={semesterLabel}
              subjects={activeSubjects}
              selectedSubject={effectiveSubject}
              selectedUnit={effectiveUnit}
              selectedTopic={effectiveTopic}
              completedTopics={completedTopics}
              onSelectSubject={handleSelectSubject}
              onSelectUnit={handleSelectUnit}
              onSelectTopic={handleSelectTopic}
              onNavigateCourses={onNavigate ? () => onNavigate('subjects') : undefined}
            />
          </aside>

          <section className="studio-workspace-card" aria-label="Learning Workspace">
            {effectiveSubject && (
              <>
                {/* Workspace Subject & Topic Header */}
                <div className="studio-workspace-banner">
                  <div className="studio-workspace-badges">
                    <span className="subject-code-badge">{effectiveSubject.code}</span>
                    {effectiveSubject.credits ? (
                      <span className="info-pill">{effectiveSubject.credits} Credits</span>
                    ) : null}
                    {sourceInfo && (
                      <span
                        className="term-pill-badge"
                        style={{
                          backgroundColor: sourceInfo.bg,
                          color: sourceInfo.color,
                          border: `1px solid ${sourceInfo.border}`,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px'
                        }}
                        title={sourceInfo.description}
                      >
                        <SourceBadgeIcon type={sourceInfo.type} />
                        <span>{sourceInfo.label}</span>
                      </span>
                    )}
                    <span className="info-pill">
                      {subjectCompletedList.length}/{subjectTopicsCount} Topics Done
                    </span>
                  </div>

                  <h2 className="studio-workspace-title">
                    {effectiveTopic ? effectiveTopic.name : effectiveSubject.title}
                  </h2>

                  <p className="studio-workspace-meta">
                    {effectiveSubject.title}
                    {effectiveUnit ? ` · Unit ${effectiveUnit.unitNumber}: ${effectiveUnit.unitTitle}` : ''}
                  </p>
                </div>

                {/* Workspace Content Area */}
                <div className="studio-workspace-body">
                  {effectiveUnits.length === 0 ? (
                    <div className="studio-empty-workspace">
                      <h3 className="studio-empty-title">No Units Listed Yet</h3>
                      <p className="studio-empty-text">
                        {effectiveSubject.code} ({effectiveSubject.title}) currently has no syllabus units configured.
                        Add units and topics in My Courses to organize your study flow.
                      </p>
                      {onNavigate && (
                        <button
                          type="button"
                          className="studio-primary-btn"
                          onClick={() => onNavigate('subjects')}
                        >
                          <IconBook size={15} />
                          <span>Configure Units in My Courses</span>
                        </button>
                      )}
                    </div>
                  ) : !effectiveTopic ? (
                    <div className="studio-empty-workspace">
                      <h3 className="studio-empty-title">No Topics Listed in Unit {effectiveUnit?.unitNumber}</h3>
                      <p className="studio-empty-text">
                        Unit {effectiveUnit?.unitNumber} ({effectiveUnit?.unitTitle}) does not contain any topics yet.
                        Select another unit from the Curriculum Navigator or add topics in My Courses.
                      </p>
                    </div>
                  ) : (
                    <div className="studio-ready-box">
                      <div className="studio-ready-icon">
                        <IconBookOpen size={22} />
                      </div>
                      <h3 className="studio-ready-heading">
                        Your learning space is ready.
                      </h3>
                      <p className="studio-ready-desc">
                        You have selected a topic from your {semesterLabel} curriculum. Review the active course, unit, and topic details below before beginning your study session.
                      </p>

                      <div className="studio-selection-summary">
                        <div className="studio-summary-cell">
                          <span className="studio-summary-label">Selected Subject</span>
                          <span className="studio-summary-value">
                            {effectiveSubject.code} — {effectiveSubject.title}
                          </span>
                        </div>
                        <div className="studio-summary-cell">
                          <span className="studio-summary-label">Selected Unit</span>
                          <span className="studio-summary-value">
                            Unit {effectiveUnit.unitNumber}: {effectiveUnit.unitTitle}
                          </span>
                        </div>
                        <div className="studio-summary-cell">
                          <span className="studio-summary-label">Selected Topic</span>
                          <span className="studio-summary-value">
                            {effectiveTopic.name}
                          </span>
                          <span
                            style={{
                              display: 'inline-block',
                              marginTop: '6px',
                              fontSize: '11.5px',
                              fontWeight: 600,
                              color: isSelectedTopicCompleted ? 'var(--forest-700)' : 'var(--text-muted)'
                            }}
                          >
                            {isSelectedTopicCompleted ? 'Status: Completed' : 'Status: In Progress'}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
