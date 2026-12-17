import React from 'react';
import {
  IconBook,
  IconCheckCircle,
  IconChevronDown,
  IconChevronRight,
  IconCircle,
  IconSparkles,
  IconUpload,
  IconUser
} from '../Icons';
import { getAllSubjectTopics, getCurriculumSourceInfo } from '../../data/curriculumData';

function SourceIcon({ type }) {
  if (type === 'verified') return <IconCheckCircle size={11} />;
  if (type === 'sample_template') return <IconSparkles size={11} />;
  if (type === 'imported') return <IconUpload size={11} />;
  return <IconUser size={11} />;
}

export default function StudioNavigator({
  semesterLabel,
  subjects = [],
  selectedSubject,
  selectedUnit,
  selectedTopic,
  completedTopics = {},
  onSelectSubject,
  onSelectUnit,
  onSelectTopic,
  onNavigateCourses
}) {
  if (!subjects || subjects.length === 0) {
    return (
      <div className="studio-nav-panel">
        <div className="studio-nav-header">
          <span className="studio-nav-kicker">{semesterLabel}</span>
          <h2 className="studio-nav-heading">Curriculum Navigator</h2>
        </div>
        <div className="studio-nav-empty">
          <p>No courses configured for {semesterLabel}.</p>
          {onNavigateCourses && (
            <button
              type="button"
              className="studio-secondary-btn"
              onClick={onNavigateCourses}
            >
              <IconBook size={14} />
              <span>Configure in My Courses</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const units = Array.isArray(selectedSubject?.units) ? selectedSubject.units : [];
  const completedIds = selectedSubject ? (completedTopics[selectedSubject.id] || []) : [];

  return (
    <div className="studio-nav-panel" aria-label="Curriculum Navigator">
      <div className="studio-nav-header">
        <span className="studio-nav-kicker">{semesterLabel}</span>
        <h2 className="studio-nav-heading">Curriculum Navigator</h2>
        <p className="studio-nav-sub">
          {subjects.length} active {subjects.length === 1 ? 'course' : 'courses'}
        </p>
      </div>

      {/* Step 1: Subject List */}
      <div className="studio-nav-section">
        <div className="studio-nav-section-label">1. Select Subject</div>
        <div className="studio-subject-list" role="listbox" aria-label="Active subjects">
          {subjects.map((sub) => {
            const isSelected = selectedSubject?.id === sub.id;
            const subTopics = getAllSubjectTopics(sub);
            const subDone = (completedTopics[sub.id] || []).length;
            const sourceInfo = getCurriculumSourceInfo(sub);

            return (
              <button
                key={sub.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`studio-subject-item ${isSelected ? 'active' : ''}`}
                onClick={() => onSelectSubject(sub)}
              >
                <div className="studio-subject-item-top">
                  <span className="studio-code-chip">{sub.code}</span>
                  <span
                    className="studio-source-chip"
                    style={{
                      color: isSelected ? '#E4ECE6' : sourceInfo.color,
                      backgroundColor: isSelected ? 'rgba(255,255,255,0.14)' : sourceInfo.bg,
                      borderColor: isSelected ? 'rgba(255,255,255,0.22)' : sourceInfo.border
                    }}
                    title={sourceInfo.description}
                  >
                    <SourceIcon type={sourceInfo.type} />
                    <span>{sourceInfo.shortLabel}</span>
                  </span>
                </div>
                <div className="studio-subject-item-title">{sub.title}</div>
                <div className="studio-subject-item-meta">
                  <span>{sub.units?.length || 0} Units</span>
                  <span>·</span>
                  <span>{subDone}/{subTopics.length} Topics</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2 & 3: Units & Topics for Selected Subject */}
      {selectedSubject && (
        <div className="studio-nav-section">
          <div className="studio-nav-section-label">2. Units &amp; Topics</div>

          {units.length === 0 ? (
            <div className="studio-nav-empty-box">
              <p>No syllabus units are listed for {selectedSubject.code} yet.</p>
              {onNavigateCourses && (
                <button
                  type="button"
                  className="studio-text-link"
                  onClick={onNavigateCourses}
                >
                  Manage units in My Courses
                </button>
              )}
            </div>
          ) : (
            <div className="studio-unit-list">
              {units.map((unit) => {
                const isUnitActive = selectedUnit?.unitNumber === unit.unitNumber;
                const topics = Array.isArray(unit.topics) ? unit.topics : [];

                return (
                  <div
                    key={unit.unitNumber}
                    className={`studio-unit-group ${isUnitActive ? 'active' : ''}`}
                  >
                    <button
                      type="button"
                      className="studio-unit-trigger"
                      aria-expanded={isUnitActive}
                      onClick={() => onSelectUnit(unit)}
                    >
                      <span className="studio-unit-trigger-icon">
                        {isUnitActive ? <IconChevronDown size={15} /> : <IconChevronRight size={15} />}
                      </span>
                      <span className="studio-unit-trigger-text">
                        <span className="studio-unit-num">Unit {unit.unitNumber}</span>
                        <span className="studio-unit-title">{unit.unitTitle}</span>
                      </span>
                      <span className="studio-unit-count">{topics.length}</span>
                    </button>

                    {isUnitActive && (
                      <div className="studio-topic-list" role="listbox" aria-label={`Topics in Unit ${unit.unitNumber}`}>
                        {topics.length === 0 ? (
                          <div className="studio-topic-empty">
                            No topics listed in this unit yet.
                          </div>
                        ) : (
                          topics.map((topic) => {
                            const isTopicSelected = selectedTopic?.id === topic.id;
                            const isDone = completedIds.includes(topic.id);

                            return (
                              <button
                                key={topic.id}
                                type="button"
                                role="option"
                                aria-selected={isTopicSelected}
                                className={`studio-topic-item ${isTopicSelected ? 'active' : ''}`}
                                onClick={() => onSelectTopic(topic, unit)}
                              >
                                <span className={`studio-topic-status ${isDone ? 'done' : ''}`}>
                                  {isDone ? <IconCheckCircle size={14} /> : <IconCircle size={14} />}
                                </span>
                                <span className="studio-topic-name">{topic.name}</span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
