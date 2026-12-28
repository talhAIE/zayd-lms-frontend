import { useEffect, useRef, useState, useCallback, useContext } from 'react';
import { AvatarReadingContext } from '@/components/avatar-reading/AvatarReadingContext';
import { useAppSelector } from '@/redux/hooks';
import { io, Socket } from 'socket.io-client';
import { attachSocketAuthRecovery, isSocketAuthRecovering } from '@/utils/socketAuthRecovery';
import { toast } from 'sonner';
import { ContentFilterWarningData } from '@/components/ui/ContentPolicyWarningModal';
import { createPendingAudioUrl, loadPendingReadingAudio, removePendingReadingAudio, savePendingReadingAudio } from '@/utils/pendingReadingAudio';
import { type ReadingVocabularyFeedback } from '@/utils/readingVocabularyFeedback';
import { uploadReadingAudio } from '@/utils/readingAudioUpload';
import type { AvatarReadingTransport } from '@/components/avatar-reading/AvatarReadingContext';

export interface HistoryItem {
  id: string;
  sender: string;
  role: 'assistant' | 'user';
  content: string;
  hint: string | null;
  feedback: string | null;
  assessments: any | null;
  audioUrl: string | null;
  createdAt: string;
  deliveryStatus?: 'sending' | 'failed';
  readingVocabularyFeedback?: ReadingVocabularyFeedback;
  readingSpeechText?: string | null;
  readingFeedbackTarget?: ReadingFeedbackTarget;
}

export interface ReadingFeedbackTarget {
  sentenceIndex: number;
  text: string;
  words: string[];
  status: 'correct' | 'retry' | 'incorrect';
}

export interface Mcq {
  id: string;
  question: string;
  options: string[] | Array<{ id: string; text: string }>;
  hint?: string;
  correct?: string | number;
  correctOptionId?: string;
}

export interface ReadingProgress {
  hasListenedToPassage: boolean;
  phase: 'reading' | 'quiz' | 'completed';
  currentSentenceIndex: number;
  totalSentences: number;
  attemptedSentenceIndexes: number[];
  acceptedSentenceIndexes: number[];
  isRetrying: boolean;
  rejectedAttemptCount: number;
  percentComplete: number;
}

export interface McqResult {
  results?: boolean[];
  passed: boolean;
  correctCount: number;
  required: number;
  message: string;
}

export interface McqAnswerFeedback {
  modeSessionId: string;
  questionId: string;
  isCorrect: boolean;
  message: string;
}

export interface RoleplayProgress {
  requiredTurns: number;
  completedTurns: number;
  remainingTurns: number;
  guidedSteps: Array<{ id: string; prompt: string; hint?: string }>;
  currentGuidedStep: { id: string; prompt: string; hint?: string } | null;
}

export interface ListeningPayload {
  stage?: 'initial' | 'question' | 'quiz' | 'transcript' | 'completed';
  narrationText?: string;
  narrationAudioUrl?: string;
  narrationVideoUrl?: string;
  kbAudioUrl?: string;
  questionText?: string;
  questionAudioUrl?: string;
  transcript?: string;
  transcriptAudioUrl?: string;
  mcqs?: Mcq[];
}

export interface SessionStatus {
  remainingSeconds: number | null;
  message?: string;
}

export interface UseModeSessionOptions {
  lessonModeId: string;
  transport?: AvatarReadingTransport;
  ephemeral?: boolean;
  restartCompleted?: boolean;
  onCompleted?: () => void;
  onBadgeUnlocked?: (badge: any) => void;
}

function hasCompletedAudioAttempt(history: HistoryItem[], attemptId: string): boolean {
  const attemptIndex = history.findIndex(message => message.hint === `audio-attempt:${attemptId}`);
  return attemptIndex >= 0 && history.slice(attemptIndex + 1).some(message => message.role === 'assistant');
}

function showPendingAudioInHistory(history: HistoryItem[], pending: HistoryItem): HistoryItem[] {
  const serverIndex = history.findIndex(message => message.hint === `audio-attempt:${pending.id}`);
  if (serverIndex < 0) return [...history, { ...pending, deliveryStatus: 'failed' }];
  return history.map((message, index) => index === serverIndex
    ? { ...message, id: pending.id, audioUrl: pending.audioUrl, deliveryStatus: 'failed' }
    : message);
}

export function useModeSession({ lessonModeId, restartCompleted = false, onCompleted, onBadgeUnlocked, transport, ephemeral = false }: UseModeSessionOptions) {
  const contextTransport = useContext(AvatarReadingContext);
  const avatarTransport = transport ?? contextTransport;
  const accountScope = useAppSelector(state => JSON.stringify([state.auth.user?.id, state.auth.user?.username]));
  const localAudioUrls = useRef(new Set<string>());
  const recordingStorageKey = `${avatarTransport?.storagePrefix ?? ''}${lessonModeId}`;
  const [socket, setSocket] = useState<Socket | null>(null);
  const [modeSessionId, setModeSessionId] = useState<string | null>(null);
  const [chatHistory, setChatHistory] = useState<HistoryItem[]>([]);
  const [contentPayload, setContentPayload] = useState<any>(null);
  const [sessionLoadError, setSessionLoadError] = useState<string | null>(null);
  const [isSessionLoading, setIsSessionLoading] = useState(true);
  const [sessionLoadAttempt, setSessionLoadAttempt] = useState(0);
  const restartCompletedRef = useRef(restartCompleted);
  const [mcqList, setMcqList] = useState<Mcq[]>([]);
  const [mcqResult, setMcqResult] = useState<McqResult | null>(null);
  const [mcqAnswerFeedback, setMcqAnswerFeedback] = useState<Record<string, McqAnswerFeedback>>({});
  const [isCheckingMcqAnswer, setIsCheckingMcqAnswer] = useState(false);
  const [listeningPayload, setListeningPayload] = useState<ListeningPayload | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [hasPendingAudio, setHasPendingAudio] = useState(false);
  const [isSocketConnected, setIsSocketConnected] = useState(false);
  const [isReconcilingAudio, setIsReconcilingAudio] = useState(false);
  const [lastNewRecordingAttemptId, setLastNewRecordingAttemptId] = useState<string | null>(null);
  const [isCompleted, setIsCompleted] = useState(false);
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>({ remainingSeconds: null });
  const [readingProgress, setReadingProgress] = useState<ReadingProgress | null>(null);
  const [roleplayProgress, setRoleplayProgress] = useState<RoleplayProgress | null>(null);
  const [isContentFilterWarningOpen, setIsContentFilterWarningOpen] = useState(false);
  const [contentFilterWarningData, setContentFilterWarningData] = useState<ContentFilterWarningData | null>(null);
  const [isAccountBlocked, setIsAccountBlocked] = useState(false);

  // Refs for tracking mutable state within socket handlers without needing to re-bind
  const modeSessionIdRef = useRef<string | null>(null);
  const modeKeyRef = useRef<string | null>(null);
  const completionHandledRef = useRef(false);
  const onCompletedRef = useRef(onCompleted);
  const onBadgeUnlockedRef = useRef(onBadgeUnlocked);
  const pendingAudioMessageIdRef = useRef<string | null>(null);
  const pendingAudioRef = useRef<{ id: string; base64: string; format: string; audioUrl: string; sessionId: string } | null>(null);
  const discardedAudioAttemptIdsRef = useRef(new Set<string>());
  const pendingAudioTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconciliationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const modeRequestInFlightRef = useRef(false);
  const reconcilingAudioRef = useRef(false);
  const audioConnectionWarningShownRef = useRef(false);
  const readingUploadRef = useRef<AbortController | null>(null);

  useEffect(() => {
    onCompletedRef.current = onCompleted;
    onBadgeUnlockedRef.current = onBadgeUnlocked;
  }, [onBadgeUnlocked, onCompleted]);

  useEffect(() => {
    if (!lessonModeId) return;

    // A mode can change without unmounting this hook. Never let its socket
    // handlers send a message to the previous lesson's session.
    modeSessionIdRef.current = null;
    modeKeyRef.current = null;
    pendingAudioMessageIdRef.current = null;
    pendingAudioRef.current = null;
    discardedAudioAttemptIdsRef.current = new Set();
    setHasPendingAudio(true);
    setLastNewRecordingAttemptId(null);
    if (pendingAudioTimeoutRef.current) clearTimeout(pendingAudioTimeoutRef.current);
    pendingAudioTimeoutRef.current = null;
    if (reconciliationTimeoutRef.current) clearTimeout(reconciliationTimeoutRef.current);
    reconciliationTimeoutRef.current = null;
    modeRequestInFlightRef.current = false;
    reconcilingAudioRef.current = false;
    audioConnectionWarningShownRef.current = false;
    setIsSocketConnected(false);
    setIsReconcilingAudio(false);
    completionHandledRef.current = false;
    setModeSessionId(null);
    setChatHistory([]);
    setContentPayload(null);
    setSessionLoadError(null);
    setIsSessionLoading(true);
    setMcqList([]);
    setMcqResult(null);
    setMcqAnswerFeedback({});
    setIsCheckingMcqAnswer(false);
    setListeningPayload(null);
    setReadingProgress(null);
    setRoleplayProgress(null);
    setIsCompleted(false);

    const accessToken = ephemeral ? null : localStorage.getItem('accessToken');
    if (!ephemeral && !accessToken) {
      setSessionLoadError('Please sign in again to load this activity.');
      setIsSessionLoading(false);
      toast.error('Authentication required');
      return;
    }

    const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:4000';
    const newSocket = avatarTransport ? avatarTransport.connect() : io(socketUrl, {
      auth: { token: accessToken },
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    const disposeAuthRecovery = avatarTransport ? () => {} : attachSocketAuthRecovery(newSocket);
    setSocket(newSocket);

    newSocket.on('connect', () => {
      console.log('[Socket] Connected');
      setIsSocketConnected(true);
      audioConnectionWarningShownRef.current = false;
      reconcilingAudioRef.current = !!pendingAudioRef.current;
      setIsReconcilingAudio(reconcilingAudioRef.current);
      if (reconciliationTimeoutRef.current) clearTimeout(reconciliationTimeoutRef.current);
      if (reconcilingAudioRef.current) {
        reconciliationTimeoutRef.current = setTimeout(() => {
          reconcilingAudioRef.current = false;
          setIsReconcilingAudio(false);
          reconciliationTimeoutRef.current = null;
        }, 10_000);
      }
      newSocket.emit('start_mode_session', { lessonModeId,
        ...(avatarTransport && restartCompletedRef.current ? { restartCompleted: true } : {}),
      });
    });

    newSocket.on('connect_error', (err) => {
      if (isSocketAuthRecovering(newSocket)) return;
      setSessionLoadError('Unable to connect to this activity. Please try again.');
      setIsSessionLoading(false);
      console.error('[Socket] Connect error:', err);
      setIsSocketConnected(false);
      if (reconciliationTimeoutRef.current) clearTimeout(reconciliationTimeoutRef.current);
      reconciliationTimeoutRef.current = null;
      reconcilingAudioRef.current = false;
      setIsReconcilingAudio(false);
      if (pendingAudioRef.current) {
        if (!audioConnectionWarningShownRef.current) {
          toast.error('Your recording is still here. Reconnect, then send this recording again.');
          audioConnectionWarningShownRef.current = true;
        }
      } else {
        toast.error('Could not connect to the learning server. Please check your connection.');
      }
    });

    newSocket.on('disconnect', (reason) => {
      console.warn('[Socket] Disconnected:', reason);
      setIsSocketConnected(false);
      if (reconciliationTimeoutRef.current) clearTimeout(reconciliationTimeoutRef.current);
      reconciliationTimeoutRef.current = null;
      reconcilingAudioRef.current = false;
      setIsReconcilingAudio(false);
      if (pendingAudioRef.current) {
        if (pendingAudioTimeoutRef.current) clearTimeout(pendingAudioTimeoutRef.current);
        pendingAudioTimeoutRef.current = null;
        modeRequestInFlightRef.current = false;
        setIsTyping(false);
        setChatHistory(prev => prev.map(message => message.id === pendingAudioRef.current?.id
          ? { ...message, deliveryStatus: 'failed' }
          : message));
        if (!audioConnectionWarningShownRef.current) {
          toast.error('Your recording is still here. Reconnect, then send this recording again.');
          audioConnectionWarningShownRef.current = true;
        }
      }
    });

    newSocket.io.on('reconnect_attempt', (attempt) => {
      console.info('[Socket] Reconnecting, attempt:', attempt);
    });

    newSocket.io.on('reconnect', (attempt) => {
      console.info('[Socket] Reconnected after attempt:', attempt);
    });

    newSocket.io.on('reconnect_error', (error) => {
      console.error('[Socket] Reconnect error:', error);
    });

    newSocket.on('mode_session_started', (session: { lessonModeId: string; modeSessionId: string; modeKey?: string; chatHistory?: HistoryItem[]; contentPayload?: any; mcqs?: Mcq[]; readingProgress?: ReadingProgress; roleplayProgress?: RoleplayProgress; isCompleted?: boolean }) => {
      console.log('[Socket] Mode session started:', session);
      if (session.lessonModeId !== lessonModeId) {
        console.warn('[Socket] Ignoring a session for a different lesson mode.');
        return;
      }
      if (modeSessionIdRef.current !== session.modeSessionId) {
        completionHandledRef.current = false;
      }
      setModeSessionId(session.modeSessionId);
      restartCompletedRef.current = false;
      setSessionLoadError(null);
      setIsSessionLoading(false);
      modeSessionIdRef.current = session.modeSessionId;
      modeKeyRef.current = session.modeKey ?? null;
      reconcilingAudioRef.current = false;
      setIsReconcilingAudio(false);
      if (reconciliationTimeoutRef.current) clearTimeout(reconciliationTimeoutRef.current);
      reconciliationTimeoutRef.current = null;
      if (pendingAudioRef.current && session.chatHistory && hasCompletedAudioAttempt(session.chatHistory, pendingAudioRef.current.id)) {
        const acknowledgedId = pendingAudioRef.current.id;
        pendingAudioRef.current = null;
        pendingAudioMessageIdRef.current = null;
        setHasPendingAudio(false);
        modeRequestInFlightRef.current = false;
        if (pendingAudioTimeoutRef.current) clearTimeout(pendingAudioTimeoutRef.current);
        pendingAudioTimeoutRef.current = null;
        if (!ephemeral) void removePendingReadingAudio(recordingStorageKey, acknowledgedId).catch(() => undefined);
      }
      if (session.chatHistory) {
        setChatHistory(prev => {
          const pending = pendingAudioRef.current && prev.find(message => message.id === pendingAudioRef.current?.id);
          return pending ? showPendingAudioInHistory(session.chatHistory!, pending) : session.chatHistory!;
        });
      }
      if (!pendingAudioRef.current) {
        void (ephemeral ? Promise.resolve(null) : loadPendingReadingAudio(recordingStorageKey)).then((draft) => {
          if (!newSocket.connected || modeSessionIdRef.current !== session.modeSessionId) return;
          if (!draft) {
            if (!pendingAudioRef.current) setHasPendingAudio(false);
            return;
          }
          if (discardedAudioAttemptIdsRef.current.has(draft.id)) {
            if (!ephemeral) void removePendingReadingAudio(recordingStorageKey, draft.id).catch(() => undefined);
            if (!pendingAudioRef.current) setHasPendingAudio(false);
            return;
          }
          if (draft.sessionId !== session.modeSessionId || (session.chatHistory && hasCompletedAudioAttempt(session.chatHistory, draft.id))) {
            if (!ephemeral) void removePendingReadingAudio(recordingStorageKey, draft.id);
            if (!pendingAudioRef.current) setHasPendingAudio(false);
            return;
          }
          if (pendingAudioRef.current) return;
          const audioUrl = createPendingAudioUrl(draft.base64, draft.format);
          pendingAudioRef.current = { id: draft.id, base64: draft.base64, format: draft.format, audioUrl, sessionId: draft.sessionId };
          pendingAudioMessageIdRef.current = draft.id;
          setHasPendingAudio(true);
          setChatHistory(prev => prev.some(message => message.id === draft.id) ? prev : showPendingAudioInHistory(prev, {
            id: draft.id, sender: 'user', role: 'user', content: '', hint: null,
            feedback: null, assessments: null, audioUrl,
            createdAt: draft.createdAt, deliveryStatus: 'failed',
          }));
        }).catch(() => {
          if (!pendingAudioRef.current) setHasPendingAudio(false);
        });
      }
      if (session.contentPayload) {
        setContentPayload(session.contentPayload);
      }
      if (session.mcqs) {
        setMcqList(session.mcqs);
        setMcqResult(null);
        setMcqAnswerFeedback({});
        setIsCheckingMcqAnswer(false);
      }
      if (session.readingProgress) {
        setReadingProgress(session.readingProgress);
      }
      if (session.roleplayProgress) {
        setRoleplayProgress(session.roleplayProgress);
      }
      setIsCompleted(session.isCompleted || false);
    });

    newSocket.on('content_payload', (payload: { contentPayload: any }) => {
      setContentPayload(payload.contentPayload);
    });

    newSocket.on('chat_history', (payload: { modeSessionId: string, chatHistory: HistoryItem[], roleplayProgress?: RoleplayProgress }) => {
      if (pendingAudioRef.current && hasCompletedAudioAttempt(payload.chatHistory, pendingAudioRef.current.id)) {
        const acknowledgedId = pendingAudioRef.current.id;
        pendingAudioRef.current = null;
        pendingAudioMessageIdRef.current = null;
        setHasPendingAudio(false);
        modeRequestInFlightRef.current = false;
        if (pendingAudioTimeoutRef.current) clearTimeout(pendingAudioTimeoutRef.current);
        pendingAudioTimeoutRef.current = null;
        if (!ephemeral) void removePendingReadingAudio(recordingStorageKey, acknowledgedId).catch(() => undefined);
      }
      setChatHistory(prev => {
        const pending = pendingAudioRef.current && prev.find(message => message.id === pendingAudioRef.current?.id);
        const history = ephemeral ? payload.chatHistory.map(message => {
          const attemptId = message.hint?.startsWith('audio-attempt:') ? message.hint.slice('audio-attempt:'.length) : undefined;
          const local = message.role === 'user' && prev.find(item => item.id === message.id || (attemptId && (item.id === attemptId || item.hint === message.hint)));
          return local && local.audioUrl?.startsWith('blob:') ? { ...message, audioUrl: local.audioUrl } : message;
        }) : payload.chatHistory;
        return pending ? showPendingAudioInHistory(history, pending) : history;
      });
      if (payload.roleplayProgress) setRoleplayProgress(payload.roleplayProgress);
    });

    newSocket.on('ai_response', (payload: { roleplayProgress?: RoleplayProgress }) => {
      setIsTyping(true);
      if (payload.roleplayProgress) setRoleplayProgress(payload.roleplayProgress);
    });

    newSocket.on('streaming_complete', (payload: { ai_response: string, feedback: string, ai_cefr_level: string, isCompleted: boolean, ttsAudioUrl?: string, hint?: string, readingProgress?: ReadingProgress, roleplayProgress?: RoleplayProgress, roleplayProgressEarned?: boolean, messageId?: string, readingVocabularyFeedback?: ReadingVocabularyFeedback, readingSpeechText?: string | null, readingFeedbackTarget?: ReadingFeedbackTarget }) => {
      modeRequestInFlightRef.current = false;
      setIsTyping(false);
      const completedAudio = ['reading-mode', 'roleplay-mode'].includes(modeKeyRef.current ?? '') ? pendingAudioRef.current : null;
      if (completedAudio) {
        if (pendingAudioTimeoutRef.current) clearTimeout(pendingAudioTimeoutRef.current);
        pendingAudioTimeoutRef.current = null;
        pendingAudioRef.current = null;
        pendingAudioMessageIdRef.current = null;
        setHasPendingAudio(false);
        if (!ephemeral) void removePendingReadingAudio(recordingStorageKey, completedAudio.id).catch(() => undefined);
      }
      if (payload.readingProgress) {
        setReadingProgress(payload.readingProgress);
      }
      if (payload.roleplayProgress) {
        setRoleplayProgress(payload.roleplayProgress);
      }
      setChatHistory(prev => [
        ...prev.map(message => completedAudio && message.id === completedAudio.id
          ? { ...message, deliveryStatus: undefined }
          : message),
        {
          id: payload.messageId || Date.now().toString(),
          sender: 'ai',
          role: 'assistant',
          content: payload.ai_response,
          feedback: payload.feedback,
          readingVocabularyFeedback: payload.readingVocabularyFeedback,
          readingSpeechText: payload.readingSpeechText,
          readingFeedbackTarget: payload.readingFeedbackTarget,
          hint: payload.hint || null,
          assessments:
            payload.roleplayProgressEarned === undefined
              ? null
              : { roleplayProgressEarned: payload.roleplayProgressEarned },
          audioUrl: payload.ttsAudioUrl || null,
          createdAt: new Date().toISOString(),
        }
      ]);
    });

    newSocket.on('reading_progress', (payload: ReadingProgress) => {
      setReadingProgress(payload);
    });

    newSocket.on('mcq_list', (payload: { modeSessionId: string, questions: Mcq[] }) => {
      setMcqList(payload.questions);
      setMcqResult(null);
      setMcqAnswerFeedback({});
      setIsCheckingMcqAnswer(false);
    });

    newSocket.on('mcq_answer_result', (payload: McqAnswerFeedback) => {
      setIsCheckingMcqAnswer(false);
      setMcqAnswerFeedback((current) => ({
        ...current,
        [payload.questionId]: payload,
      }));
    });

    newSocket.on('mcq_result', (payload: McqResult) => {
      setMcqResult(payload);
      if (!payload.passed) {
        toast.error(payload.message || `Need ${payload.required} correct to pass`);
      } else {
        toast.success(payload.message || 'Quiz completed!');
        setMcqList([]);
      }
    });

    newSocket.on('chat_completed', (payload: { roleplayProgress?: RoleplayProgress }) => {
      if (completionHandledRef.current) return;
      completionHandledRef.current = true;
      if (payload.roleplayProgress) setRoleplayProgress(payload.roleplayProgress);
      setIsCompleted(true);
      void Promise.resolve(onCompletedRef.current?.()).catch(() => {
        toast.error('Your lesson finished, but progress could not be refreshed.');
      });
    });

    newSocket.on('listening_payload', (payload: ListeningPayload) => {
      setListeningPayload(payload);
      if (payload.mcqs && Array.isArray(payload.mcqs)) {
        setMcqList(payload.mcqs);
      }
    });

    newSocket.on('speech_transcribed', (payload: { textMessage: string, assessments: any, audioUrl?: string, clientAttemptId?: string }) => {
      const pendingAudioMessageId = payload.clientAttemptId || pendingAudioMessageIdRef.current;
      if (!['reading-mode', 'roleplay-mode'].includes(modeKeyRef.current ?? '') && pendingAudioMessageId && pendingAudioMessageId === pendingAudioMessageIdRef.current) {
        if (pendingAudioTimeoutRef.current) clearTimeout(pendingAudioTimeoutRef.current);
        pendingAudioTimeoutRef.current = null;
        pendingAudioMessageIdRef.current = null;
        pendingAudioRef.current = null;
        setHasPendingAudio(false);
        if (!ephemeral) void removePendingReadingAudio(recordingStorageKey, pendingAudioMessageId).catch(() => undefined);
      }
      setChatHistory(prev => {
        if (pendingAudioMessageId) {
          const updated = prev.map(message =>
            message.id === pendingAudioMessageId
              ? {
                  ...message,
                  content: payload.textMessage,
                  assessments: payload.assessments,
                  audioUrl: payload.audioUrl || message.audioUrl,
                  // Keep recovery available until the assistant response is saved.
                  deliveryStatus: pendingAudioRef.current?.id === pendingAudioMessageId ? message.deliveryStatus : undefined,
                }
              : message,
          );
          if (updated.some(message => message.id === pendingAudioMessageId)) return updated;
          if (updated.some(message => message.hint === `audio-attempt:${pendingAudioMessageId}`)) return updated;
        }

        return [
          ...prev,
          {
            id: Date.now().toString(),
            sender: 'user',
            role: 'user',
            content: payload.textMessage,
            hint: null,
            feedback: null,
            assessments: payload.assessments,
            audioUrl: payload.audioUrl || null,
            createdAt: new Date().toISOString(),
          },
        ];
      });
    });

    newSocket.on('audio_already_received', () => {
      modeRequestInFlightRef.current = false;
      setIsTyping(false);
    });

    newSocket.on('session_status', (payload: { remainingSeconds: number, message?: string }) => {
      setSessionStatus({ remainingSeconds: payload.remainingSeconds, message: payload.message });
    });

    newSocket.on('content_filter_warning', (payload: any) => {
      setContentFilterWarningData({
        message: payload.message,
        violationType: payload.violationType,
        severity: payload.severity,
        violationCount: payload.violationCount,
        remainingWarnings: payload.remainingWarnings,
      });
      setIsContentFilterWarningOpen(true);
      modeRequestInFlightRef.current = false;
      setIsTyping(false);
    });

    newSocket.on('account_blocked', (payload: { message: string }) => {
      setIsAccountBlocked(true);
      modeRequestInFlightRef.current = false;
      setIsTyping(false);
      toast.error(payload.message || 'Your account has been blocked.');
      newSocket.disconnect();
      if (ephemeral) {
        for (const url of localAudioUrls.current) URL.revokeObjectURL(url);
        localAudioUrls.current.clear();
      }
      if (avatarTransport) return;
      window.setTimeout(() => {
        window.location.assign('/login');
      }, 2000);
    });

    newSocket.on('error', (payload: { message: string, clientAttemptId?: string, code?: string }) => {
      if (isSocketAuthRecovering(newSocket)) return;
      if (!modeSessionIdRef.current) {
        setSessionLoadError(payload.message || 'Unable to load this activity. Please try again.');
        setIsSessionLoading(false);
      }
      const pending = pendingAudioRef.current;
      if (payload.code === 'NO_SPEECH' || payload.code === 'UNCLEAR_SPEECH') {
        if (payload.clientAttemptId && pending?.id !== payload.clientAttemptId) return;
        if (pending) {
          if (pendingAudioTimeoutRef.current) clearTimeout(pendingAudioTimeoutRef.current);
          pendingAudioTimeoutRef.current = null;
          discardedAudioAttemptIdsRef.current.add(pending.id);
          pendingAudioRef.current = null;
          pendingAudioMessageIdRef.current = null;
          setHasPendingAudio(false);
          setLastNewRecordingAttemptId(pending.id);
          setChatHistory(prev => prev.filter(message => message.id !== pending.id));
          if (pending.audioUrl.startsWith('blob:')) URL.revokeObjectURL(pending.audioUrl);
          if (!ephemeral) void removePendingReadingAudio(recordingStorageKey, pending.id).catch(() => undefined);
        }
      } else if (pending && (!payload.clientAttemptId || payload.clientAttemptId === pending.id)) {
        if (pendingAudioTimeoutRef.current) clearTimeout(pendingAudioTimeoutRef.current);
        pendingAudioTimeoutRef.current = null;
        setChatHistory(prev => prev.map(message => message.id === pending.id
          ? { ...message, deliveryStatus: 'failed' }
          : message));
      }
      toast.error(payload.code === 'UNCLEAR_SPEECH' && modeKeyRef.current === 'reading-mode'
        ? 'Please try reading this sentence again.'
        : payload.message);
      modeRequestInFlightRef.current = false;
      setIsTyping(false);
      setIsCheckingMcqAnswer(false);
    });

    newSocket.on('badge_unlocked', (payload: any) => {
      toast.success(`Badge Unlocked: ${payload.name}!`);
      if (onBadgeUnlockedRef.current) onBadgeUnlockedRef.current(payload);
    });

    return () => {
      disposeAuthRecovery();
      readingUploadRef.current?.abort();
      if (pendingAudioTimeoutRef.current) clearTimeout(pendingAudioTimeoutRef.current);
      pendingAudioTimeoutRef.current = null;
      if (reconciliationTimeoutRef.current) clearTimeout(reconciliationTimeoutRef.current);
      reconciliationTimeoutRef.current = null;
      newSocket.disconnect();
      if (ephemeral) {
        for (const url of localAudioUrls.current) URL.revokeObjectURL(url);
        localAudioUrls.current.clear();
      }
      setSocket((currentSocket) => currentSocket === newSocket ? null : currentSocket);
    };
  }, [lessonModeId, avatarTransport, recordingStorageKey, sessionLoadAttempt, ephemeral, accountScope]);

  const reloadSession = useCallback(() => setSessionLoadAttempt(attempt => attempt + 1), []);

  const sendMessage = useCallback((text: string) => {
    if (
      !socket ||
      !modeSessionIdRef.current ||
      isAccountBlocked ||
      modeRequestInFlightRef.current
    ) return;
    modeRequestInFlightRef.current = true;
    setIsTyping(true);
    setChatHistory(prev => [
      ...prev,
      {
        id: Date.now().toString(),
        sender: 'user',
        role: 'user',
        content: text,
        hint: null,
        feedback: null,
        assessments: null,
        audioUrl: null,
        createdAt: new Date().toISOString(),
      }
    ]);
    socket.emit('text', { modeSessionId: modeSessionIdRef.current, textMessage: text });
  }, [socket, isAccountBlocked]);

  const dispatchAudio = useCallback((id: string, base64: string, format: string, sessionId: string) => {
    if (!socket) return;
    if (modeKeyRef.current !== 'reading-mode' && (modeKeyRef.current !== 'roleplay-mode' || ephemeral)) {
      socket.emit('audio', { modeSessionId: sessionId, audioBuffer: base64, format, clientAttemptId: id });
      return;
    }
    const controller = new AbortController();
    readingUploadRef.current = controller;
    const upload = avatarTransport?.upload ?? ((params: Parameters<typeof uploadReadingAudio>[0]) => uploadReadingAudio({ ...params, audioRoute: modeKeyRef.current === 'roleplay-mode' ? 'roleplay-audio' : 'reading-audio' }));
    void upload({ sessionId, attemptId: id, base64, format, signal: controller.signal }).then(events => {
      if (controller.signal.aborted || modeSessionIdRef.current !== sessionId || pendingAudioRef.current?.id !== id) return;
      // Reuse the same state handlers as socket audio, without sending the file
      // through a size-limited socket or depending on server-instance affinity.
      for (const { event, payload } of events) {
        for (const listener of socket.listeners(event)) listener(payload);
      }
    }).catch(error => {
      if (controller.signal.aborted || modeSessionIdRef.current !== sessionId || pendingAudioRef.current?.id !== id) return;
      const body = error.response?.data;
      const message = Array.isArray(body?.message) ? body.message.join(' ') : body?.message;
      const payload = { clientAttemptId: id, code: body?.code, message: message || error.message || 'Upload failed. Your recording is saved and can be sent again.' };
      for (const listener of socket.listeners('error')) listener(payload);
    }).finally(() => {
      if (readingUploadRef.current === controller) readingUploadRef.current = null;
    });
  }, [socket, avatarTransport, ephemeral]);

  const sendAudio = useCallback(async (base64Audio: string, format: string = 'wav', localAudioUrl?: string): Promise<boolean> => {
    if (pendingAudioRef.current) {
      toast.error('Please finish or retry the previous recording first.');
      return false;
    }
    if (!localAudioUrl && ['reading-mode', 'roleplay-mode'].includes(modeKeyRef.current ?? '')) localAudioUrl = createPendingAudioUrl(base64Audio, format);
    if (ephemeral && localAudioUrl?.startsWith('blob:')) localAudioUrls.current.add(localAudioUrl);
    const id = crypto.randomUUID();
    if (localAudioUrl && modeSessionIdRef.current) {
      pendingAudioMessageIdRef.current = id;
      pendingAudioRef.current = { id, base64: base64Audio, format, audioUrl: localAudioUrl, sessionId: modeSessionIdRef.current };
      setHasPendingAudio(true);
      setChatHistory(prev => [...prev, {
        id, sender: 'user', role: 'user', content: '', hint: null,
        feedback: null, assessments: null, audioUrl: localAudioUrl,
        createdAt: new Date().toISOString(), deliveryStatus: 'sending',
      }]);
      try {
        if (!ephemeral) await savePendingReadingAudio({
          lessonModeId: recordingStorageKey, sessionId: modeSessionIdRef.current, id,
          base64: base64Audio, format, createdAt: new Date().toISOString(),
        });
      } catch {
        toast.error('This browser could not save the recording for recovery after a refresh.');
      }
    }
    if (
      !socket ||
      !socket.connected ||
      !modeSessionIdRef.current ||
      isAccountBlocked ||
      modeRequestInFlightRef.current
    ) {
      if (localAudioUrl) {
        setChatHistory(prev => prev.map(message => message.id === id ? { ...message, deliveryStatus: 'failed' } : message));
      }
      toast.error('Your recording is still here. Reconnect, then send this recording again.');
      return false;
    }
    modeRequestInFlightRef.current = true;
    setIsTyping(true);
    dispatchAudio(id, base64Audio, format, modeSessionIdRef.current);
    pendingAudioTimeoutRef.current = setTimeout(() => {
      if (pendingAudioRef.current?.id !== id) return;
      modeRequestInFlightRef.current = false;
      setIsTyping(false);
      setChatHistory(prev => prev.map(message => message.id === id ? { ...message, deliveryStatus: 'failed' } : message));
      toast.error('Recording is taking too long. Please retry it.');
    }, 180_000);
    return true;
  }, [socket, isAccountBlocked, lessonModeId, dispatchAudio, recordingStorageKey, ephemeral]);

  const retryAudio = useCallback(() => {
    const pending = pendingAudioRef.current;
    if (!pending) return;
    if (!socket?.connected) {
      toast.error('Your recording is still here. Please reconnect before sending it again.');
      return;
    }
    if (reconcilingAudioRef.current || modeRequestInFlightRef.current) {
      toast.error('Please wait while we check whether your recording was received.');
      return;
    }
    if (modeSessionIdRef.current !== pending.sessionId) {
      toast.error('This recording belongs to an earlier session. Please reopen the lesson.');
      return;
    }
    modeRequestInFlightRef.current = true;
    setIsTyping(true);
    setChatHistory(prev => prev.map(message => message.id === pending.id
      ? { ...message, deliveryStatus: 'sending' }
      : message));
    dispatchAudio(pending.id, pending.base64, pending.format, pending.sessionId);
    pendingAudioTimeoutRef.current = setTimeout(() => {
      if (pendingAudioRef.current?.id !== pending.id) return;
      modeRequestInFlightRef.current = false;
      setIsTyping(false);
      setChatHistory(prev => prev.map(message => message.id === pending.id ? { ...message, deliveryStatus: 'failed' } : message));
      toast.error('Recording is taking too long. Please retry it.');
    }, 180_000);
  }, [socket, dispatchAudio]);

  const discardAudio = useCallback(async (attemptId: string) => {
    const pending = pendingAudioRef.current;
    if (!pending || pending.id !== attemptId) return;
    if (modeRequestInFlightRef.current || reconcilingAudioRef.current) {
      toast.error('Please wait while we check this recording.');
      return;
    }
    try {
      if (!ephemeral) await removePendingReadingAudio(recordingStorageKey, attemptId);
    } catch {
      toast.error('The saved copy could not be removed. It may reappear after a refresh.');
    }
    if (pendingAudioRef.current?.id !== attemptId) return;
    if (pendingAudioTimeoutRef.current) clearTimeout(pendingAudioTimeoutRef.current);
    pendingAudioTimeoutRef.current = null;
    discardedAudioAttemptIdsRef.current.add(attemptId);
    pendingAudioRef.current = null;
    pendingAudioMessageIdRef.current = null;
    setHasPendingAudio(false);
    setLastNewRecordingAttemptId(attemptId);
    setIsTyping(false);
    setChatHistory(prev => prev.flatMap(message => {
      if (message.id !== attemptId) return [message];
      if (!message.content.trim()) return [];
      return [{
        ...message,
        deliveryStatus: undefined,
        audioUrl: message.audioUrl?.startsWith('blob:') ? null : message.audioUrl,
      }];
    }));
    if (pending.audioUrl.startsWith('blob:')) URL.revokeObjectURL(pending.audioUrl);
  }, [lessonModeId, recordingStorageKey, ephemeral]);

  const submitMcqs = useCallback((answers: Array<number | string>) => {
    if (!socket || !modeSessionIdRef.current || isAccountBlocked) return;
    socket.emit('submit_mcqs', { modeSessionId: modeSessionIdRef.current, answers });
  }, [socket, isAccountBlocked]);

  const startListening = useCallback(() => {
    if (!socket || !modeSessionIdRef.current || isAccountBlocked) return;
    socket.emit('start_listening', { modeSessionId: modeSessionIdRef.current });
  }, [socket, isAccountBlocked]);

  const nextListeningStage = useCallback(() => {
    if (!socket || !modeSessionIdRef.current || isAccountBlocked) return;
    socket.emit('next_listening_stage', { modeSessionId: modeSessionIdRef.current });
  }, [socket, isAccountBlocked]);

  const checkMcqAnswer = useCallback((questionId: string, answer: number | string) => {
    if (!socket || !modeSessionIdRef.current || isAccountBlocked || isCheckingMcqAnswer) return;
    setIsCheckingMcqAnswer(true);
    socket.emit('check_mcq_answer', {
      modeSessionId: modeSessionIdRef.current,
      questionId,
      answer,
    });
  }, [socket, isAccountBlocked, isCheckingMcqAnswer]);

  const clearMcqAnswerFeedback = useCallback((questionId: string) => {
    setMcqAnswerFeedback((current) => {
      if (!(questionId in current)) return current;
      const { [questionId]: _discarded, ...remaining } = current;
      return remaining;
    });
  }, []);

  const markReadingPassageListened = useCallback(() => {
    if (!socket || !modeSessionIdRef.current || isAccountBlocked) return;
    socket.emit('reading_passage_listened', {
      modeSessionId: modeSessionIdRef.current,
    });
  }, [socket, isAccountBlocked]);

  const retryReadingPassageAudio = useCallback(() => {
    if (!socket?.connected || !lessonModeId || isAccountBlocked) return false;
    socket.emit('start_mode_session', { lessonModeId });
    return true;
  }, [socket, lessonModeId, isAccountBlocked]);

  const restartSession = useCallback(() => {
    if (!socket || !lessonModeId || isAccountBlocked) return;
    if (pendingAudioRef.current) {
      if (!ephemeral) void removePendingReadingAudio(recordingStorageKey, pendingAudioRef.current.id).catch(() => undefined);
      pendingAudioRef.current = null;
      pendingAudioMessageIdRef.current = null;
      setHasPendingAudio(false);
    }
    if (pendingAudioTimeoutRef.current) clearTimeout(pendingAudioTimeoutRef.current);
    pendingAudioTimeoutRef.current = null;
    setChatHistory([]);
    setMcqList([]);
    setMcqResult(null);
    setListeningPayload(null);
    setReadingProgress(null);
    setRoleplayProgress(null);
    setIsCompleted(false);
    if (avatarTransport) {
      modeSessionIdRef.current = null;
      setModeSessionId(null);
      setContentPayload(null);
      setSessionLoadError(null);
      setIsSessionLoading(true);
    }
    socket.emit('restart_mode_session', { lessonModeId });
  }, [socket, lessonModeId, isAccountBlocked, recordingStorageKey, avatarTransport]);

  const resetActivityTimer = useCallback(() => {
    if (!socket || !modeSessionIdRef.current) return;
    socket.emit('reset_activity_timer', { modeSessionId: modeSessionIdRef.current });
  }, [socket]);

  return {
    modeSessionId,
    chatHistory,
    contentPayload,
    sessionLoadError,
    isSessionLoading,
    reloadSession,
    mcqList,
    mcqResult,
    mcqAnswerFeedback,
    isCheckingMcqAnswer,
    listeningPayload,
    readingProgress,
    roleplayProgress,
    isTyping,
    hasPendingAudio,
    isSocketConnected,
    isReconcilingAudio,
    lastNewRecordingAttemptId,
    setIsTyping,
    isCompleted,
    sessionStatus,
    isAccountBlocked,
    isContentFilterWarningOpen,
    setIsContentFilterWarningOpen,
    contentFilterWarningData,
    resetActivityTimer,
    sendMessage,
    sendAudio,
    retryAudio,
    discardAudio,
    submitMcqs,
    checkMcqAnswer,
    clearMcqAnswerFeedback,
    startListening,
    nextListeningStage,
    markReadingPassageListened,
    retryReadingPassageAudio,
    restartSession
  };
}
