import React, { useState, useRef } from 'react';
import { IconX, IconUser, IconCheckCircle, IconAlertTriangle } from './Icons';
import {
  isSupabaseConfigured
} from '../services/supabaseClient';
import {
  signInWithEmail,
  signUpWithEmail,
  signOutAccount,
  isValidEmailAddress,
  normalizeEmailAddress
} from '../services/authService';
import {
  BACKUP_FORMAT_VERSION,
  createStudentBackupPayload,
  downloadBackupJson,
  validateAndPreviewBackup,
  applySafeCloudRestore
} from '../services/backupService';
import { generateMigrationPreview } from '../services/migrationPreviewService';

export default function AuthModal({
  onClose,
  authSession,
  cloudProfile,
  localProfileName,
  workspaceState,
  syncStatus = 'Offline',
  lastSyncedAt = null,
  syncError = '',
  pendingSyncCount = 0,
  onRetrySync,
  onRestoreComplete,
  onAuthSuccess,
  onSignedOut,
  onShowToast
}) {
  const initialName =
    localProfileName && localProfileName !== 'Engineering Student' ? localProfileName : '';
  const [activeSection, setActiveSection] = useState('account'); // 'account' | 'backup' | 'migration'
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState(initialName);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  // Backup & Restore state
  const [exportingBackup, setExportingBackup] = useState(false);
  const [exportResult, setExportResult] = useState(null);
  const [exportError, setExportError] = useState('');
  const [validatingBackup, setValidatingBackup] = useState(false);
  const [restorePreview, setRestorePreview] = useState(null);
  const [restoreFileName, setRestoreFileName] = useState('');
  const [applyingRestore, setApplyingRestore] = useState(false);
  const [restoreDoneInfo, setRestoreDoneInfo] = useState(null);
  const fileInputRef = useRef(null);

  // Phase 4C Migration Preview state (strictly read-only)
  const [migrationPreview, setMigrationPreview] = useState(null);
  const [loadingMigrationPreview, setLoadingMigrationPreview] = useState(false);
  const [migrationPreviewError, setMigrationPreviewError] = useState('');
  const [showAllRegistryKeys, setShowAllRegistryKeys] = useState(false);

  const configured = isSupabaseConfigured();
  const user = authSession?.user || null;
  const currentUid = user?.id || null;
  const activeMigrationPreview =
    migrationPreview && migrationPreview.targetUserId === currentUid ? migrationPreview : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (!configured) {
      setErrorMsg('Cloud authentication is not configured in environment variables.');
      return;
    }

    const normalizedEmail = normalizeEmailAddress(email);
    if (!isValidEmailAddress(normalizedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!password || password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const res = await signUpWithEmail({
          email: normalizedEmail,
          password,
          fullName: fullName.trim() || localProfileName || 'Engineering Student'
        });

        if (res.requiresEmailConfirmation) {
          setInfoMsg(
            `Account created for ${normalizedEmail}. Please check your inbox and verify your email address, then sign in.`
          );
          onShowToast?.('Account created! Check your email to confirm.');
        } else {
          onAuthSuccess?.(res);
          onShowToast?.('Account created and signed in!');
          onClose?.();
        }
      } else {
        const res = await signInWithEmail({ email: normalizedEmail, password });
        onAuthSuccess?.(res);
        onShowToast?.(`Signed in as ${res.user?.email || normalizedEmail}`);
        onClose?.();
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Authentication request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      await signOutAccount();
      setMigrationPreview(null);
      setMigrationPreviewError('');
      setRestorePreview(null);
      setRestoreDoneInfo(null);
      onSignedOut?.();
      onShowToast?.('Signed out. Your local study data remains safe on this device.');
      onClose?.();
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to sign out.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportBackup = async () => {
    setExportError('');
    setExportingBackup(true);
    try {
      const payload = await createStudentBackupPayload({ authSession, workspaceState });
      const fileInfo = downloadBackupJson(payload);
      setExportResult({
        ...fileInfo,
        formatVersion: payload.formatVersion,
        createdAt: payload.createdAt,
        totalRecords: payload.summary?.totalRecords ?? 0
      });
      onShowToast?.(`Backup downloaded (${payload.summary?.totalRecords ?? 0} records).`);
    } catch (err) {
      setExportError(err?.message || 'Unable to generate JSON backup.');
    } finally {
      setExportingBackup(false);
    }
  };

  const handleSelectBackupFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreFileName(file.name);
    setRestoreDoneInfo(null);
    setValidatingBackup(true);
    try {
      const rawText = await file.text();
      const preview = await validateAndPreviewBackup({
        rawInput: rawText,
        currentUser: user
      });
      setRestorePreview(preview);
    } catch (err) {
      setRestorePreview({
        valid: false,
        canApply: false,
        blockingErrors: [err?.message || 'Unable to read selected JSON file.'],
        warnings: [],
        metadata: null,
        previewSummary: null,
        domainRows: []
      });
    } finally {
      setValidatingBackup(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleApplyRestore = async () => {
    if (!restorePreview?.canApply || !user?.id) return;
    setApplyingRestore(true);
    try {
      const res = await applySafeCloudRestore({
        previewResult: restorePreview,
        currentUser: user
      });
      setRestoreDoneInfo(res);
      await onRestoreComplete?.(res);
      onShowToast?.(
        `Restore complete: ${res.appliedCount} restored, ${res.skippedNewerCount + res.skippedDuplicateCount} preserved.`
      );
    } catch (err) {
      setRestorePreview((prev) =>
        prev
          ? {
              ...prev,
              canApply: false,
              blockingErrors: [...(prev.blockingErrors || []), err?.message || 'Restore failed.']
            }
          : prev
      );
    } finally {
      setApplyingRestore(false);
    }
  };

  const handleLoadMigrationPreview = async () => {
    setMigrationPreviewError('');
    setLoadingMigrationPreview(true);
    try {
      const report = await generateMigrationPreview({ currentUser: user });
      setMigrationPreview(report);
    } catch (err) {
      setMigrationPreviewError(err?.message || 'Unable to generate migration preview.');
    } finally {
      setLoadingMigrationPreview(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="Sagevanta Account">
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: activeSection === 'migration' ? '680px' : activeSection === 'backup' ? '580px' : '460px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        <div className="modal-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '11.5px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--forest-700)', letterSpacing: '0.04em' }}>
              <IconUser size={14} />
              <span>Sagevanta Student Account</span>
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, color: 'var(--forest-950)', margin: '3px 0 0' }}>
              {activeSection === 'migration'
                ? 'Legacy Data Migration Preview'
                : activeSection === 'backup'
                ? 'JSON Backup & Safe Restore'
                : user
                ? 'Account & Session Status'
                : mode === 'signin'
                ? 'Sign In to Sagevanta'
                : 'Create Student Account'}
            </h2>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close account modal"
          >
            <IconX size={18} />
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr',
            gap: '6px',
            margin: '0 22px',
            padding: '4px',
            borderRadius: '10px',
            backgroundColor: 'var(--bg-card-warm)',
            border: '1px solid var(--border-card)'
          }}
        >
          <button
            type="button"
            onClick={() => setActiveSection('account')}
            style={{
              padding: '7px 8px',
              borderRadius: '7px',
              border: 'none',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 700,
              backgroundColor: activeSection === 'account' ? '#FFFFFF' : 'transparent',
              color: activeSection === 'account' ? 'var(--forest-950)' : 'var(--text-secondary)',
              boxShadow: activeSection === 'account' ? 'var(--shadow-sm)' : 'none'
            }}
          >
            Account &amp; Sync
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('backup')}
            style={{
              padding: '7px 8px',
              borderRadius: '7px',
              border: 'none',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 700,
              backgroundColor: activeSection === 'backup' ? '#FFFFFF' : 'transparent',
              color: activeSection === 'backup' ? 'var(--forest-950)' : 'var(--text-secondary)',
              boxShadow: activeSection === 'backup' ? 'var(--shadow-sm)' : 'none'
            }}
          >
            Backup &amp; Restore
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveSection('migration');
              if (!activeMigrationPreview && !loadingMigrationPreview) {
                handleLoadMigrationPreview();
              }
            }}
            style={{
              padding: '7px 8px',
              borderRadius: '7px',
              border: 'none',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 700,
              backgroundColor: activeSection === 'migration' ? '#FFFFFF' : 'transparent',
              color: activeSection === 'migration' ? 'var(--forest-950)' : 'var(--text-secondary)',
              boxShadow: activeSection === 'migration' ? 'var(--shadow-sm)' : 'none'
            }}
          >
            Migration Preview
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px', overflowY: 'auto' }}>
          {activeSection === 'backup' ? (
            <>
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(104, 143, 120, 0.1)',
                  border: '1px solid var(--border-sage)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--forest-950)', fontSize: '14px' }}>
                      Export Complete JSON Backup
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                      Format: <code>{BACKUP_FORMAT_VERSION}</code> · Excludes secret keys &amp; auth tokens
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    disabled={exportingBackup}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: 'var(--forest-900)',
                      color: '#FFFFFF',
                      fontWeight: 700,
                      fontSize: '12.5px',
                      cursor: exportingBackup ? 'not-allowed' : 'pointer',
                      opacity: exportingBackup ? 0.7 : 1
                    }}
                  >
                    {exportingBackup ? 'Preparing JSON...' : 'Download JSON Backup'}
                  </button>
                </div>
                {exportError && (
                  <div style={{ marginTop: '8px', fontSize: '12px', color: '#991B1B' }}>{exportError}</div>
                )}
                {exportResult && (
                  <div style={{ marginTop: '8px', fontSize: '12px', color: 'var(--forest-900)' }}>
                    Saved <strong>{exportResult.filename}</strong> ({exportResult.totalRecords} records · {new Date(exportResult.createdAt).toLocaleString()})
                  </div>
                )}
              </div>

              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: '10px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid var(--border-card)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, color: 'var(--forest-950)', fontSize: '14px' }}>
                    Restore from JSON Backup
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px', lineHeight: 1.45 }}>
                    Validates schema &amp; account ownership first. Restores strictly under your signed-in account, preserves newer cloud records, and keeps existing localStorage &amp; offline queues untouched.
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <input
                    ref={fileInputRef}
                    id="backup-restore-file"
                    type="file"
                    accept=".json,application/json"
                    onChange={handleSelectBackupFile}
                    style={{ fontSize: '12.5px', color: 'var(--forest-900)', maxWidth: '100%' }}
                  />
                  {restorePreview && (
                    <button
                      type="button"
                      onClick={() => {
                        setRestorePreview(null);
                        setRestoreFileName('');
                        setRestoreDoneInfo(null);
                      }}
                      style={{
                        padding: '5px 10px',
                        borderRadius: '6px',
                        border: '1px solid var(--border-card)',
                        backgroundColor: 'var(--bg-card-warm)',
                        color: 'var(--text-secondary)',
                        fontSize: '12px',
                        cursor: 'pointer'
                      }}
                    >
                      Clear Preview
                    </button>
                  )}
                </div>

                {validatingBackup && (
                  <div style={{ fontSize: '12.5px', color: 'var(--forest-800)' }}>
                    Validating backup structure &amp; checking cloud conflicts...
                  </div>
                )}

                {restorePreview && (
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '8px',
                      backgroundColor: 'var(--bg-card-warm)',
                      border: '1px solid var(--border-card)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px'
                    }}
                  >
                    <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--forest-950)' }}>
                      Restore Preview {restoreFileName ? `— ${restoreFileName}` : ''}
                    </div>

                    {restorePreview.metadata && (
                      <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                        Version: <strong>{restorePreview.metadata.formatVersion}</strong> · Created:{' '}
                        {restorePreview.metadata.createdAt
                          ? new Date(restorePreview.metadata.createdAt).toLocaleString()
                          : 'Invalid'}
                      </div>
                    )}

                    {restorePreview.blockingErrors?.length > 0 && (
                      <div
                        role="alert"
                        style={{
                          padding: '9px 11px',
                          borderRadius: '7px',
                          backgroundColor: '#FEF2F2',
                          border: '1px solid #FECACA',
                          color: '#991B1B',
                          fontSize: '12px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px'
                        }}
                      >
                        {restorePreview.blockingErrors.map((errText, idx) => (
                          <div key={idx}>• {errText}</div>
                        ))}
                      </div>
                    )}

                    {restorePreview.warnings?.length > 0 && (
                      <div
                        style={{
                          padding: '8px 10px',
                          borderRadius: '7px',
                          backgroundColor: '#FFFBEB',
                          border: '1px solid #FDE68A',
                          color: '#92400E',
                          fontSize: '11.5px',
                          maxHeight: '78px',
                          overflowY: 'auto'
                        }}
                      >
                        {restorePreview.warnings.map((w, idx) => (
                          <div key={idx}>• {w}</div>
                        ))}
                      </div>
                    )}

                    {restorePreview.previewSummary && (
                      <>
                        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', fontSize: '12px', color: 'var(--forest-900)' }}>
                          <span><strong>In Backup:</strong> {restorePreview.previewSummary.totalInBackup}</span>
                          <span><strong>To Add:</strong> {restorePreview.previewSummary.totalToAdd}</span>
                          <span><strong>Newer Updates:</strong> {restorePreview.previewSummary.totalToUpdate}</span>
                          <span>
                            <strong>Preserved Newer/Dup:</strong>{' '}
                            {restorePreview.previewSummary.totalSkippedNewerCloud +
                              restorePreview.previewSummary.totalSkippedDuplicate}
                          </span>
                        </div>

                        <div style={{ maxHeight: '150px', overflowY: 'auto', border: '1px solid var(--border-card)', borderRadius: '6px', backgroundColor: '#FFFFFF' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px' }}>
                            <thead>
                              <tr style={{ backgroundColor: 'rgba(104, 143, 120, 0.1)', textAlign: 'left', color: 'var(--forest-900)' }}>
                                <th style={{ padding: '6px 8px' }}>Domain</th>
                                <th style={{ padding: '6px 6px' }}>Backup</th>
                                <th style={{ padding: '6px 6px' }}>Add</th>
                                <th style={{ padding: '6px 6px' }}>Update</th>
                                <th style={{ padding: '6px 6px' }}>Skip</th>
                              </tr>
                            </thead>
                            <tbody>
                              {restorePreview.domainRows
                                .filter((r) => r.inBackup > 0)
                                .map((row) => (
                                  <tr key={row.label} style={{ borderTop: '1px solid var(--border-card)' }}>
                                    <td style={{ padding: '5px 8px', fontWeight: 600, color: 'var(--forest-950)' }}>{row.label}</td>
                                    <td style={{ padding: '5px 6px' }}>{row.inBackup}</td>
                                    <td style={{ padding: '5px 6px', color: row.toAdd > 0 ? 'var(--forest-800)' : 'var(--text-muted)' }}>{row.toAdd}</td>
                                    <td style={{ padding: '5px 6px' }}>{row.toUpdate}</td>
                                    <td style={{ padding: '5px 6px', color: 'var(--text-muted)' }}>
                                      {row.skippedNewerCloud + row.skippedDuplicate}
                                    </td>
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}

                    {restoreDoneInfo && (
                      <div
                        role="status"
                        style={{
                          padding: '9px 11px',
                          borderRadius: '7px',
                          backgroundColor: 'rgba(104, 143, 120, 0.16)',
                          border: '1px solid var(--border-sage)',
                          color: 'var(--forest-950)',
                          fontSize: '12px',
                          fontWeight: 600
                        }}
                      >
                        Restore finished: {restoreDoneInfo.appliedCount} applied,{' '}
                        {restoreDoneInfo.skippedNewerCount} newer cloud kept,{' '}
                        {restoreDoneInfo.skippedDuplicateCount} duplicates skipped.
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '2px' }}>
                      <button
                        type="button"
                        onClick={handleApplyRestore}
                        disabled={
                          applyingRestore ||
                          !restorePreview.canApply ||
                          (restorePreview.previewSummary?.totalToAdd || 0) +
                            (restorePreview.previewSummary?.totalToUpdate || 0) ===
                            0
                        }
                        style={{
                          padding: '8px 15px',
                          borderRadius: '8px',
                          border: 'none',
                          backgroundColor: 'var(--forest-900)',
                          color: '#FFFFFF',
                          fontWeight: 700,
                          fontSize: '12.5px',
                          cursor:
                            applyingRestore ||
                            !restorePreview.canApply ||
                            (restorePreview.previewSummary?.totalToAdd || 0) +
                              (restorePreview.previewSummary?.totalToUpdate || 0) ===
                              0
                              ? 'not-allowed'
                              : 'pointer',
                          opacity:
                            applyingRestore ||
                            !restorePreview.canApply ||
                            (restorePreview.previewSummary?.totalToAdd || 0) +
                              (restorePreview.previewSummary?.totalToUpdate || 0) ===
                              0
                              ? 0.55
                              : 1
                        }}
                      >
                        {applyingRestore ? 'Restoring Safely...' : 'Apply Safe Restore'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : activeSection === 'migration' ? (
            <>
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  backgroundColor: '#FFFBEB',
                  border: '1px solid #FDE68A',
                  color: '#92400E',
                  fontSize: '12px',
                  lineHeight: 1.45,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                  flexWrap: 'wrap'
                }}
              >
                <div>
                  <strong>Preview Only (Read-Only):</strong> Compares your browser&apos;s{' '}
                  <code>studynest_*</code> storage against{' '}
                  {user ? <strong>{user.email}</strong> : 'local inspection (sign in for cloud diff)'}.
                  Zero localStorage, queue, or Supabase records are modified.
                </div>
                <button
                  type="button"
                  onClick={handleLoadMigrationPreview}
                  disabled={loadingMigrationPreview}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '7px',
                    border: '1px solid #F59E0B',
                    backgroundColor: '#FFFFFF',
                    color: '#92400E',
                    fontWeight: 700,
                    fontSize: '12px',
                    cursor: loadingMigrationPreview ? 'not-allowed' : 'pointer'
                  }}
                >
                  {loadingMigrationPreview ? 'Scanning...' : 'Scan & Refresh'}
                </button>
              </div>

              {migrationPreviewError && (
                <div role="alert" style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: '12px' }}>
                  {migrationPreviewError}
                </div>
              )}

              {migrationPreview?.cloudError && (
                <div style={{ padding: '9px 12px', borderRadius: '8px', backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', color: '#92400E', fontSize: '12px' }}>
                  {migrationPreview.cloudError}
                </div>
              )}

              {activeMigrationPreview && (
                <>
                  {/* KPI Summary Grid */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                      gap: '8px'
                    }}
                  >
                    {[
                      { label: 'Keys Audited', value: activeMigrationPreview.totals.totalKeysInspected, sub: `${activeMigrationPreview.totals.keysPresentInBrowser} present` },
                      { label: 'Local Records', value: activeMigrationPreview.totals.totalLocalRecords, sub: `Queue: ${activeMigrationPreview.totals.offlineQueueCount}` },
                      { label: 'Cloud Records', value: activeMigrationPreview.totals.totalCloudRecords, sub: activeMigrationPreview.cloudConnected ? 'Live RLS' : 'Not connected' },
                      {
                        label: 'Safe to Migrate',
                        value: activeMigrationPreview.totals.totalSafeToMigrate,
                        sub:
                          activeMigrationPreview.totals.totalExcludedSamples > 0
                            ? `${activeMigrationPreview.totals.totalExcludedSamples} sample excluded`
                            : undefined,
                        color: 'var(--forest-800)'
                      },
                      { label: 'Possible Dups', value: activeMigrationPreview.totals.totalPossibleDuplicates, color: '#92400E' },
                      { label: 'Needs Review', value: activeMigrationPreview.totals.totalManualAttention, sub: `${activeMigrationPreview.totals.totalConflicts} conflicts`, color: activeMigrationPreview.totals.totalManualAttention > 0 ? '#991B1B' : 'var(--forest-800)' }
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        style={{
                          padding: '9px 10px',
                          borderRadius: '8px',
                          backgroundColor: '#FFFFFF',
                          border: '1px solid var(--border-card)'
                        }}
                      >
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 600 }}>{stat.label}</div>
                        <div style={{ fontSize: '17px', fontWeight: 800, color: stat.color || 'var(--forest-950)', marginTop: '2px' }}>
                          {stat.value}
                        </div>
                        {stat.sub && <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>{stat.sub}</div>}
                      </div>
                    ))}
                  </div>

                  {/* Filter toggle + Table */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--forest-950)' }}>
                      Local vs. Cloud Comparison ({showAllRegistryKeys ? 'All 34 Keys' : 'Active / Non-Empty Domains'})
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAllRegistryKeys((prev) => !prev)}
                      style={{
                        padding: '5px 10px',
                        borderRadius: '6px',
                        border: '1px solid var(--border-card)',
                        backgroundColor: 'var(--bg-card-warm)',
                        color: 'var(--forest-900)',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      {showAllRegistryKeys ? 'Show Non-Empty Only' : 'Show All 34 Keys'}
                    </button>
                  </div>

                  <div style={{ maxHeight: '210px', overflowY: 'auto', border: '1px solid var(--border-card)', borderRadius: '8px', backgroundColor: '#FFFFFF' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px' }}>
                      <thead>
                        <tr style={{ backgroundColor: 'rgba(104, 143, 120, 0.1)', textAlign: 'left', color: 'var(--forest-900)', position: 'sticky', top: 0 }}>
                          <th style={{ padding: '7px 8px' }}>Domain / Storage Key</th>
                          <th style={{ padding: '7px 6px' }}>Supabase Table &amp; View State</th>
                          <th style={{ padding: '7px 6px' }}>Local</th>
                          <th style={{ padding: '7px 6px' }}>Cloud</th>
                          <th style={{ padding: '7px 6px' }}>Safe</th>
                          <th style={{ padding: '7px 6px' }}>Dup</th>
                          <th style={{ padding: '7px 6px' }}>Review</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeMigrationPreview.domainRows
                          .filter(
                            (row) =>
                              showAllRegistryKeys ||
                              row.keyPresentInBrowser ||
                              row.cloudCount > 0 ||
                              row.manualAttentionCount > 0 ||
                              (row.excludedSampleCount || 0) > 0
                          )
                          .map((row) => (
                            <tr key={row.storageKey} style={{ borderTop: '1px solid var(--border-card)' }}>
                              <td style={{ padding: '6px 8px' }}>
                                <div style={{ fontWeight: 700, color: 'var(--forest-950)' }}>{row.label}</div>
                                <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                                  <code>{row.storageKey}</code>
                                </div>
                                {(row.excludedSampleCount || 0) > 0 && (
                                  <div
                                    style={{
                                      display: 'inline-block',
                                      marginTop: '3px',
                                      padding: '1px 6px',
                                      borderRadius: '999px',
                                      backgroundColor: 'rgba(104, 143, 120, 0.14)',
                                      border: '1px solid var(--border-sage)',
                                      color: 'var(--forest-800)',
                                      fontSize: '10px',
                                      fontWeight: 700
                                    }}
                                  >
                                    {row.excludedSampleCount} built-in sample{row.excludedSampleCount === 1 ? '' : 's'} excluded
                                  </div>
                                )}
                              </td>
                              <td style={{ padding: '6px 6px' }}>
                                <div style={{ fontSize: '11px', color: 'var(--forest-900)' }}>{row.supabaseTable}</div>
                                <div style={{ fontSize: '10px', color: row.hydrationStatus === 'unhydrated_cloud' ? '#92400E' : 'var(--text-muted)', fontWeight: 600 }}>
                                  {row.hydrationStatus === 'hydrated_4a'
                                    ? 'Synced & UI Hydrated (4A)'
                                    : row.hydrationStatus === 'unhydrated_cloud'
                                    ? `Cloud table ready · View (${row.uiView}) still reads local`
                                    : row.hydrationStatus === 'device_only'
                                    ? 'Device preference only'
                                    : 'Legacy superseded key'}
                                </div>
                              </td>
                              <td style={{ padding: '6px 6px' }}>{row.localCount}</td>
                              <td style={{ padding: '6px 6px' }}>{row.cloudCount}</td>
                              <td style={{ padding: '6px 6px', fontWeight: 700, color: row.safeToMigrateCount > 0 ? 'var(--forest-800)' : 'var(--text-muted)' }}>
                                {row.safeToMigrateCount}
                              </td>
                              <td style={{ padding: '6px 6px', color: row.possibleDuplicateCount > 0 ? '#92400E' : 'var(--text-muted)' }}>
                                {row.possibleDuplicateCount}
                              </td>
                              <td style={{ padding: '6px 6px', fontWeight: 700, color: row.manualAttentionCount > 0 ? '#991B1B' : 'var(--text-muted)' }}>
                                {row.manualAttentionCount}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Unhydrated Cloud Domains Summary */}
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: '8px',
                      backgroundColor: 'var(--bg-card-warm)',
                      border: '1px solid var(--border-card)'
                    }}
                  >
                    <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--forest-950)', marginBottom: '4px' }}>
                      Cloud Tables Not Yet Hydrated Into Views ({activeMigrationPreview.totals.unhydratedDomainCount} keys ·{' '}
                      {activeMigrationPreview.totals.unhydratedDomainsWithCloudData} with live cloud data)
                    </div>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      {activeMigrationPreview.unhydratedCloudDomains
                        .filter((d) => d.cloudCount > 0 || d.localCount > 0)
                        .slice(0, 6)
                        .map((d) => `${d.label} (${d.uiView}: ${d.localCount} local, ${d.cloudCount} cloud)`)
                        .join(' · ') || 'No unhydrated domains currently hold local or cloud records.'}
                    </div>
                  </div>

                  {/* Manual Attention / Conflicts / Invalid List */}
                  {activeMigrationPreview.domainRows.some((r) => r.attentionItems.length > 0) && (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        backgroundColor: '#FEF2F2',
                        border: '1px solid #FECACA',
                        color: '#991B1B',
                        fontSize: '11.5px',
                        maxHeight: '120px',
                        overflowY: 'auto'
                      }}
                    >
                      <div style={{ fontWeight: 700, marginBottom: '4px' }}>
                        Records Requiring Manual Attention ({activeMigrationPreview.totals.totalManualAttention})
                      </div>
                      {activeMigrationPreview.domainRows
                        .flatMap((r) => r.attentionItems.map((it) => ({ domain: r.label, ...it })))
                        .slice(0, 20)
                        .map((it, idx) => (
                          <div key={idx}>
                            • <strong>{it.domain}</strong> [{it.sampleLabel}]: {it.reason}
                          </div>
                        ))}
                    </div>
                  )}

                  {/* Excluded Built-In Sample Records List */}
                  {activeMigrationPreview.domainRows.some((r) => (r.excludedSampleItems?.length || 0) > 0) && (
                    <div
                      data-testid="migration-excluded-section"
                      style={{
                        flexShrink: 0,
                        padding: '12px 14px',
                        borderRadius: '10px',
                        backgroundColor: 'rgba(104, 143, 120, 0.1)',
                        border: '1px solid var(--border-sage)',
                        color: 'var(--forest-950)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px'
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--forest-950)' }}>
                          Excluded Built-In Sample Records ({activeMigrationPreview.totals.totalExcludedSamples}) — Kept Locally Only
                        </div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px', lineHeight: 1.4 }}>
                          Kept in browser storage only and excluded from Supabase migration.
                        </div>
                      </div>

                      <div
                        className="migration-excluded-scroll"
                        data-testid="migration-excluded-list"
                        tabIndex={0}
                        aria-label="Excluded built-in sample records list"
                        style={{
                          minHeight: '110px',
                          maxHeight: '168px',
                          paddingRight: '6px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px'
                        }}
                      >
                        {activeMigrationPreview.domainRows
                          .flatMap((r) => (r.excludedSampleItems || []).map((it) => ({ domain: r.label, ...it })))
                          .map((it, idx) => (
                            <div
                              key={`${it.domain}-${it.id || it.sampleLabel}-${idx}`}
                              data-testid={`excluded-item-${it.sampleLabel}`}
                              style={{
                                flexShrink: 0,
                                padding: '8px 10px',
                                borderRadius: '7px',
                                backgroundColor: '#FFFFFF',
                                border: '1px solid var(--border-card)',
                                fontSize: '12px',
                                lineHeight: 1.45,
                                wordBreak: 'break-word'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '2px' }}>
                                <strong style={{ color: 'var(--forest-950)' }}>{it.domain}</strong>
                                <code
                                  style={{
                                    padding: '1px 6px',
                                    borderRadius: '5px',
                                    backgroundColor: 'rgba(104, 143, 120, 0.14)',
                                    border: '1px solid var(--border-sage)',
                                    color: 'var(--forest-800)',
                                    fontSize: '11px',
                                    fontWeight: 700
                                  }}
                                >
                                  {it.sampleLabel}
                                </code>
                              </div>
                              <div style={{ color: 'var(--text-secondary)', fontSize: '11.5px' }}>
                                {it.reason}
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          ) : user ? (
            <>
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(104, 143, 120, 0.12)',
                  border: '1px solid var(--border-sage)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: 'var(--forest-950)', fontSize: '14px' }}>
                  <IconCheckCircle size={17} style={{ color: 'var(--forest-700)' }} />
                  <span>Signed In</span>
                </div>
                <div style={{ fontSize: '13px', color: 'var(--forest-900)', marginTop: '6px' }}>
                  <strong>Email:</strong> {user.email}
                </div>
                <div style={{ fontSize: '13px', color: 'var(--forest-900)', marginTop: '3px' }}>
                  <strong>Cloud Profile:</strong>{' '}
                  {cloudProfile
                    ? `${cloudProfile.full_name} (Active)`
                    : 'Provisioning...'}
                </div>
                <div style={{ fontSize: '13px', color: 'var(--forest-900)', marginTop: '3px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span>
                    <strong>Sync Status:</strong> {syncStatus}
                    {pendingSyncCount > 0 ? ` (${pendingSyncCount} pending)` : ''}
                  </span>
                  {lastSyncedAt && syncStatus === 'Synced' && (
                    <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                      · Updated {new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>
                {syncError && syncStatus === 'Sync failed' && (
                  <div style={{ fontSize: '12px', color: '#991B1B', marginTop: '6px' }}>
                    {syncError}
                  </div>
                )}
              </div>

              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--bg-card-warm)',
                  border: '1px solid var(--border-card)',
                  fontSize: '12.5px',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.5
                }}
              >
                Connected modules (Profile, Courses, Progress, Tasks &amp; Assignments, Study Sessions, and Notes) sync automatically per student account while preserving existing localStorage data.
              </div>

              {errorMsg && (
                <div style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: '12.5px' }}>
                  {errorMsg}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px', flexWrap: 'wrap' }}>
                {onRetrySync && (
                  <button
                    type="button"
                    onClick={onRetrySync}
                    disabled={syncStatus === 'Syncing'}
                    style={{
                      padding: '9px 14px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-sage)',
                      backgroundColor: 'rgba(104, 143, 120, 0.14)',
                      color: 'var(--forest-950)',
                      fontWeight: 600,
                      fontSize: '13px',
                      cursor: syncStatus === 'Syncing' ? 'not-allowed' : 'pointer'
                    }}
                  >
                    {syncStatus === 'Syncing' ? 'Syncing...' : syncStatus === 'Sync failed' ? 'Retry Sync' : 'Sync Now'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    padding: '9px 16px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-card)',
                    backgroundColor: '#FFFFFF',
                    color: 'var(--forest-900)',
                    fontWeight: 600,
                    fontSize: '13px',
                    cursor: 'pointer'
                  }}
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={submitting}
                  style={{
                    padding: '9px 18px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: 'var(--forest-900)',
                    color: '#FFFFFF',
                    fontWeight: 600,
                    fontSize: '13px',
                    cursor: submitting ? 'not-allowed' : 'pointer',
                    opacity: submitting ? 0.7 : 1
                  }}
                >
                  {submitting ? 'Signing Out...' : 'Sign Out'}
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '6px',
                  padding: '4px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--bg-card-warm)',
                  border: '1px solid var(--border-card)'
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  style={{
                    padding: '8px 10px',
                    borderRadius: '7px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: 700,
                    backgroundColor: mode === 'signin' ? '#FFFFFF' : 'transparent',
                    color: mode === 'signin' ? 'var(--forest-950)' : 'var(--text-secondary)',
                    boxShadow: mode === 'signin' ? 'var(--shadow-sm)' : 'none'
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  style={{
                    padding: '8px 10px',
                    borderRadius: '7px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: 700,
                    backgroundColor: mode === 'signup' ? '#FFFFFF' : 'transparent',
                    color: mode === 'signup' ? 'var(--forest-950)' : 'var(--text-secondary)',
                    boxShadow: mode === 'signup' ? 'var(--shadow-sm)' : 'none'
                  }}
                >
                  Create Account
                </button>
              </div>

              {!configured && (
                <div style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', color: '#92400E', fontSize: '12.5px', display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <IconAlertTriangle size={16} />
                  <span>Supabase environment variables are not configured in this build.</span>
                </div>
              )}

              {mode === 'signup' && (
                <div>
                  <label htmlFor="auth-full-name" style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                    Full Name
                  </label>
                  <input
                    id="auth-full-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ananya Sharma"
                    autoComplete="name"
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-card)',
                      fontSize: '13.5px',
                      color: 'var(--forest-950)',
                      backgroundColor: '#FFFFFF'
                    }}
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Email Address *
                </label>
                <input
                  id="auth-email"
                  type="email"
                  inputMode="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. student@gmail.com"
                  autoComplete="email"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-card)',
                    fontSize: '13.5px',
                    color: 'var(--forest-950)',
                    backgroundColor: '#FFFFFF'
                  }}
                />
              </div>

              <div>
                <label htmlFor="auth-password" style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Password * (min 6 characters)
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-card)',
                    fontSize: '13.5px',
                    color: 'var(--forest-950)',
                    backgroundColor: '#FFFFFF'
                  }}
                />
              </div>

              {errorMsg && (
                <div role="alert" style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: '12.5px' }}>
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div role="status" style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: 'rgba(104, 143, 120, 0.14)', border: '1px solid var(--border-sage)', color: 'var(--forest-950)', fontSize: '12.5px' }}>
                  {infoMsg}
                </div>
              )}

              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                Signing in keeps all existing local study notes, courses, and progress untouched on this device.
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    padding: '9px 16px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-card)',
                    backgroundColor: '#FFFFFF',
                    color: 'var(--forest-900)',
                    fontWeight: 600,
                    fontSize: '13px',
                    cursor: 'pointer'
                  }}
                >
                  Continue Offline
                </button>
                <button
                  type="submit"
                  disabled={submitting || !configured}
                  style={{
                    padding: '9px 18px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: 'var(--forest-900)',
                    color: '#FFFFFF',
                    fontWeight: 700,
                    fontSize: '13px',
                    cursor: submitting || !configured ? 'not-allowed' : 'pointer',
                    opacity: submitting || !configured ? 0.65 : 1
                  }}
                >
                  {submitting
                    ? mode === 'signup'
                      ? 'Creating Account...'
                      : 'Signing In...'
                    : mode === 'signup'
                      ? 'Create Account'
                      : 'Sign In'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
