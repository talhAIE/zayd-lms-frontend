/** Adaptive v1 learner-safe contracts. Private authoring packages are never wire DTOs. */
export const ADAPTIVE_API = '/api/v1/adaptive-learning';
export type AdaptiveId = string; // UUID for runtime entities; taxonomy codes remain opaque strings.
export type AdaptiveErrorCode = 'AD_DISABLED'|'AD_UNAUTHORIZED'|'AD_NOT_FOUND'|'AD_UNAVAILABLE'|'AD_CONTENT_NOT_READY'|'AD_INVALID_REQUEST'|'AD_REVISION_CONFLICT'|'AD_REQUEST_CONFLICT'|'AD_PHASE_CONFLICT'|'AD_CONTENT_EXHAUSTED'|'AD_RATE_LIMITED';
export interface AdaptiveError {status:false;error:{code:AdaptiveErrorCode;message:string}}
export interface AdaptiveEnvelope<T>{status:true;data:T}
export interface AdaptiveOwner {userId:string;region:'ROW';programId:string}
export interface AdaptiveMutation {requestId:string;expectedRevision:number}
export interface AdaptiveStart {requestId:string;versionId:string}
export type AdaptiveMode='diagnostic'|'practice'|'mastery';
export type AdaptivePhase='active'|'submitted'|'completed'|'expired'|'abandoned';
export type AdaptiveReadiness='unknown'|'weak'|'ready'|'locked';
export type AdaptiveLearningStatus='not_started'|'in_progress'|'proficient'|'mastered'|'teacher_placed';
export interface AdaptiveVersion {contentVersionId:string;taxonomyVersionId:string;policyVersionId:string}
export interface AdaptiveProgram {id:string;code:'STEP';title:string;available:boolean;version:AdaptiveVersion|null}
export interface AdaptiveSkill {id:string;parentId:string|null;title:string;isLeaf:boolean;readiness:AdaptiveReadiness;status:AdaptiveLearningStatus;practiceScore:number;verifiedMastery:boolean;reason:string|null}
export interface AdaptivePathItem {id:string;skillId:string;order:number;state:'queued'|'active'|'completed'|'blocked'|'bypassed';source:'diagnostic'|'practice'|'teacher';reason:string}
export interface AdaptivePath {id:string;revision:number;version:AdaptiveVersion;items:AdaptivePathItem[]}
export interface AdaptiveQuestion {id:string;skillId:string;prompt:string;instruction?:string;options:Array<{id:string;label:string;text:string}>;stimulusId:string|null}
export interface AdaptiveStimulus {id:string;kind:'text'|'image'|'audio';text?:string;assetId?:string}
export interface AdaptiveSession {id:string;owner:AdaptiveOwner;version:AdaptiveVersion;mode:AdaptiveMode;phase:AdaptivePhase;revision:number;currentQuestion:(AdaptiveQuestion&{servedItemId:string})|null;stimulus:AdaptiveStimulus|null;answeredCount:number;maximumQuestions:number;deadline:string|null;lastSavedAt:string}
export interface AdaptiveAnswer extends AdaptiveMutation {servedItemId:string;optionId:string}
export interface AdaptivePracticeFeedback {attemptId:string;isCorrect:boolean;explanation:string|null;pointsDelta:number;practiceScore:number;difficultyTier:number;assisted:boolean;masteryEligible:boolean}
/** Evaluations return session state only, never correctness/keys/hints until finalized. */
export type AdaptiveAnswerResponse={session:AdaptiveSession;feedback:null}|{session:AdaptiveSession&{mode:'practice'};feedback:AdaptivePracticeFeedback};
export interface AdaptiveFinish extends AdaptiveMutation {} // No client scores or correctness accepted.
export interface AdaptiveResult {sessionId:string;mode:AdaptiveMode;completedAt:string;coverage:'sufficient'|'insufficient';branches:Array<{skillId:string;theta:number|null;answered:number}>;mastery:{correct:number;total:5;passed:boolean}|null;version:AdaptiveVersion}
export interface AdaptiveMediaRequest {sessionId:string;assetId:string}
export interface AdaptiveResource {id:string;skillId:string;kind:'concept'|'pdf'|'video';title:string;assetId:string|null;text:string|null;durationSeconds:number|null}
export interface AdaptiveTutorRequest extends AdaptiveMutation {skillId:string;practiceSessionId:string;text:string}
export interface AdaptiveOverride extends AdaptiveMutation {studentId:string;skillId:string;action:'reorder_path'|'assign_skill'|'unlock_dependency'|'teacher_placed_status';reason:string;position?:number}
export interface AdaptiveTeacherRow {studentId:string;diagnosticAt:string|null;verifiedMastered:number;eligibleLeaves:number;currentSkillId:string|null;needsHelp:boolean}
export interface AdaptivePage<T>{items:T[];nextCursor:string|null}

/** Diagnostic endpoints return this projection directly inside AdaptiveEnvelope. */
export interface AdaptiveDiagnosticEvidence {skillId:string;branch:string;answered:number;readiness:'unknown'|'weak'|'ready';diagnosedStrength:boolean;verifiedMastery:false}
export interface AdaptiveDiagnosticView extends AdaptiveSession {
 stopReason?:'stable'|'maximum'|'deadline'|'exhausted'|null;
 result?:{coverage:'sufficient'|'insufficient';branches:Array<{skillId:string;theta:number|null;answered:number}>;skills:AdaptiveDiagnosticEvidence[]};
}
export interface AdaptiveDiagnosticOverview {available:boolean;version:AdaptiveVersion|null;sessionId:string|null}

export interface AdaptivePathSkill {
 id:string;parentId:string|null;branch:string|null;code:string;title:string;isLeaf:boolean;eligible:boolean;contentReady:boolean;
 readiness:AdaptiveReadiness;status:AdaptiveLearningStatus;practiceScore:number;verifiedMastery:boolean;diagnosedStrength:boolean;
 evidence:{source:'unknown'|'diagnostic'|'practice'|'independent_check'|'teacher';observations:number;assisted:number;independent:number};
 assignment:'queued'|'active'|'completed'|'blocked'|'bypassed'|'excluded';reason:string;hardPrerequisites:string[];softPrerequisites:string[];
}
export interface AdaptivePathSnapshot {
 teacherDecisionCount?:number;
 id:string;owner:AdaptiveOwner;revision:number;version:AdaptiveVersion;diagnosticSessionId:string;updatedAt:string;
 state:'active'|'complete'|'exhausted'|'empty';coverage:'sufficient'|'insufficient';currentSkillId:string|null;order:string[];skills:AdaptivePathSkill[];
 branches:Array<{skillId:string;title:string;eligible:number;verifiedMastered:number;inProgress:number;weak:number;unknown:number;locked:number;diagnosedStrength:number;teacherPlaced:number;assessed:number;progress:number}>;
}
export interface AdaptivePathSelection extends AdaptiveMutation {pathId:string;skillId:string}
export interface AdaptivePathRebuild extends AdaptiveMutation {pathId:string|null}

export interface AdaptivePracticeView extends AdaptiveSession {
 skillId:string;skillTitle:string;practiceScore:number;targetTier:number;servedTier:number|null;reviewOnly:boolean;assisted:boolean;hint:string|null;hintAvailable:boolean;
 feedback:(AdaptivePracticeFeedback&{credited:boolean;servedItemId:string})|null;
 remediation:'errors'|'stalled'|null;masteryEligible:boolean;uniqueAnswered:number;
 stopReason:'tier_unavailable'|'exhausted'|'session_limit'|'finished'|null;
}
export interface AdaptivePracticeOverview {version:AdaptiveVersion;sessionId:string|null;blockedByOtherSkill:boolean;practiceScore:number;skillTitle:string}

export interface AdaptiveTeachingResource {id:string;skillId:string;title:string;kind:'concept'|'pdf'|'audio'|'video';text:string|null;assetId:string|null;lineages:string[]}
export interface AdaptiveLearningView {
 owner:AdaptiveOwner;version:AdaptiveVersion;pathId:string;revision:number;originSkillId:string;originTitle:string;targetSkillId:string;targetTitle:string;
 resources:Array<Pick<AdaptiveTeachingResource,'id'|'skillId'|'title'|'kind'>>;foundations:Array<{id:string;title:string}>;detour:boolean;
 recommendation:{kind:'resource'|'prerequisite'|'unavailable';resourceId:string|null;skillId:string|null;reason:string};practiceSessionId:string|null;aiEnabled:boolean;aiAvailable:boolean;
}
export interface AdaptiveLearningResult {learning:AdaptiveLearningView;resource:Pick<AdaptiveTeachingResource,'id'|'skillId'|'title'|'kind'|'text'|'assetId'>|null}
export interface AdaptiveLearningMutation extends AdaptiveMutation {pathId:string}
export interface AdaptiveTutorResult {operationId:string;status:'pending'|'completed'|'fallback';reply:string|null;reason:'disabled'|'unavailable'|'limit'|'provider'|'stale'|'timeout'|null;learning:AdaptiveLearningView}

export interface AdaptiveMasteryView extends AdaptiveSession {skillId:string;skillTitle:string;result:{passed:boolean;correct:number;total:5;reason:'completed'|'expired';nextSkillId:string|null}|null}
export interface AdaptiveMasteryOverview {eligible:boolean;requiresPracticeFinish:boolean;sessionId:string|null;version:AdaptiveVersion;reason:'eligible'|'practice_required'|'content_unavailable'|'mastered';skillTitle:string}

export interface AdaptiveTeacherDecision {teacherId?:string;at?:string;action:'reorder_path'|'assign_skill'|'unlock_dependency'|'teacher_placed_status';skillId:string;position?:number;sequence:number;reason:string}
export interface AdaptiveReport {
 studentId:string;path:AdaptivePathSnapshot|null;attempts:Array<{mode:string;assisted:boolean;attempts:number;correct:number;credited:number}>;
 history:Array<{sessionId:string;date:string;version:AdaptiveVersion;coverage:'sufficient'|'insufficient';branches:Array<{skillId:string;theta:number|null;answered:number}>;comparableToPrevious:boolean;growth:Array<{skillId:string;delta:number}>}>;
 decisions?:AdaptiveTeacherDecision[];groups:Array<'weak_skills'|'evidence_gaps'|'remediation'|'high_assistance'>;overrideCount:number;canOverride:boolean;
}
export interface AdaptiveReassessment {due:boolean;reason:'days'|'milestone'|'insufficient'|'current';canStart:boolean;pathId:string;pathRevision:number;version:AdaptiveVersion;sessionId:string|null;pathNeedsUpdate:boolean;newMasteries:number}
