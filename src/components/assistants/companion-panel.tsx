'use client'

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { createClient } from '@/lib/supabase/client';
import { Bot, Loader2, Send, User, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/lib/i18n/use-language';
import { cn } from '@/lib/utils';

type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
}

type Availability = 'unknown' | 'ready' | 'error'
const AssistantReply = dynamic(() => import('./assistant-reply'))

function normaliseAssistantReply(content: string, language: string): string {
  const trimmed = content.trim()
  const unsupportedText = "This file type is not supported. Please use PNG or JPG images under 8 MB."
  if (trimmed === unsupportedText) {
    return language === 'ar'
      ? 'الملف المرفوع غير مدعوم حالياً. استخدم صور PNG أو JPG لا تتجاوز 8 ميجابايت ثم حاول مرة أخرى.'
      : 'That attachment is not supported yet. Please upload PNG or JPG images under 8 MB and resend your question.'
  }
  return content
}

function interpretCompanionError(raw: string | undefined, language: string): string {
  const fallback =
    language === 'ar'
      ? 'تعذر تشغيل المساعد الآن. يرجى المحاولة بعد لحظات.'
      : 'The assistant is unavailable right now. Please try again shortly.'

  if (!raw) return fallback
  const normalized = raw.toLowerCase()
  if (normalized === 'unverified_reply') return language === 'ar'
    ? 'تعذّر إعداد إجابة تستند إلى المعلومات المتاحة. أعد السؤال أو أضف قياسات الحقل.'
    : 'The assistant could not support its answer with the available information. Try asking again or add field measurements.'
  if (normalized === 'incomplete_reply') return language === 'ar'
    ? 'بلغ الرد حدّ الطول قبل اكتماله. أرسل سؤالًا عن نقطة واحدة لأعطيك إجابة كاملة.'
    : 'The reply reached its length limit. Ask about one part to get a complete answer.'

  if (normalized.includes('unsupported content') || normalized.includes('content fields')) {
    return language === 'ar'
      ? 'هذا النوع من الطلبات غير مدعوم حالياً. أعد صياغة سؤالك كنص واضح بدون مرفقات أو تنسيقات خاصة.'
      : 'This type of request is not supported yet. Please rephrase your question as plain text without special formatting.'
  }

  if (normalized.includes('unauthorized') || normalized.includes('api key')) {
    return language === 'ar'
      ? 'تحقق من مفتاح مزود الذكاء الاصطناعي ثم أعد المحاولة.'
      : 'Please verify the AI provider key and try again.'
  }

  if (normalized.includes('rate limit')) {
    return language === 'ar' ? 'تم بلوغ الحد الأقصى للطلبات. انتظر قليلاً ثم أعد الإرسال.' : 'You hit the request limit. Wait a moment and retry.'
  }

  return fallback
}

export interface CompanionProps {
  isOpen: boolean
  onClose: () => void
}

export default function VerifiedCompanion({ isOpen, onClose }: CompanionProps) {
  const [account, setAccount] = useState<string | null | undefined>(undefined)

  useEffect(() => {
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      setAccount(null);
      return;
    }
    const auth = createClient().auth;
    let expected: string | null | undefined = undefined;
    let generation = 0;
    let deferred: ReturnType<typeof setTimeout> | undefined;
    const {
      data: { subscription },
    } = auth.onAuthStateChange((_event, session) => {
      const next = session?.user.id ?? null;
      if (next === expected) return;
      expected = next;
      const request = ++generation;
      clearTimeout(deferred);
      setAccount(next ? undefined : null);
      if (!next) return;
      // Keep verification outside Supabase's auth-state callback lock.
      deferred = setTimeout(() => {
        auth
          .getUser()
          .then(({ data, error }) => {
            if (request === generation)
              setAccount(!error && data.user?.id === next ? next : null);
          })
          .catch(() => {
            if (request === generation) setAccount(null);
          });
      }, 0);
    });
    return () => {
      ++generation;
      clearTimeout(deferred);
      subscription.unsubscribe();
    };
  }, []);

  return (
    <CompanionPanel
      key={account ?? (account === null ? 'guest' : 'checking')}
      account={account}
      isOpen={isOpen}
      onClose={onClose}
    />
  );
}

function CompanionPanel({
  account,
  isOpen,
  onClose,
}: {
  account: string | null | undefined;
  isOpen: boolean;
  onClose: () => void;
}) {
  const { t, language, direction } = useTranslation()

  const welcomeMessage = useMemo(
    () =>
      t('smart_companion.welcome', {
        fallback:
          language === 'ar'
            ? 'مرحبًا! أنا المساعد الذكي العام. اسألني عن أي شيء يخص المنصة أو كيفية استخدام الأدوات.'
            : 'Hi! I am the platform companion. Ask me anything about this app or how to use its tools.',
      }),
    [language, t],
  )

  const [input, setInput] = useState('')
  const [availability, setAvailability] = useState<Availability>('unknown')
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requestRef = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      requestRef.current?.abort();
      requestRef.current = null;
    },
    []
  );
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const visibleMessages: ChatMessage[] = [
    { id: 'welcome', role: 'assistant', content: welcomeMessage },
    ...messages,
  ]
  const scrollRef = useRef<HTMLDivElement>(null)

  const placeholder = useMemo(
    () =>
      t('smart_companion.placeholder', {
        fallback: language === 'ar' ? 'اكتب سؤالك هنا...' : 'Type your question here...',
      }),
    [language, t],
  )

  const examples = useMemo(
    () => [
      t('smart_companion.examples.operations', {
        fallback: language === 'ar' ? 'ما المهام الحالية لكل المزارع؟' : "What's on today's task list?",
      }),
      t('smart_companion.examples.alerts', {
        fallback: language === 'ar' ? 'فسر تنبيه الري الأخير.' : 'Explain the latest irrigation alert.',
      }),
      t('smart_companion.examples.explain', {
        fallback: language === 'ar' ? 'ماذا يعني مخطط NDVI؟' : 'What does the NDVI chart mean?',
      }),
    ],
    [language, t],
  )

  const title = useMemo(
    () =>
      t('smart_companion.title', {
        // Brand the assistant explicitly as ADHAM in both languages
        fallback: 'ADHAM',
      }),
    [language, t],
  )

  const assistantLabel = useMemo(
    () =>
      t('smart_companion.agent_name', {
        // Force label to ADHAM regardless of locale
        fallback: 'ADHAM',
      }),
    [language, t],
  )

  const agriHighlights = useMemo(() => {
    if (language === 'ar') {
      return [
        'قارن مشاهد الحقل من تواريخ مختلفة عند مراجعة مؤشر NDVI.',
        'تحقق من تاريخ ومصدر قراءة الرطوبة قبل تقييم الري.',
        'دوّن الأعراض التي رأيتها أثناء المعاينة الميدانية.',
      ];
    }
    return [
      'Compare dated scenes from the same field when reviewing NDVI.',
      'Check the timestamp and source of a moisture reading before evaluating irrigation.',
      'Record symptoms observed during field scouting.',
    ];
  }, [language]);

  useEffect(() => {
    if (!account || !isOpen) return;
    let isMounted = true
    async function checkAvailability() {
      try {
        const res = await fetch('/api/ai-assistant/providers', { cache: 'no-store' })
        if (!isMounted) return;
        if (!res.ok) {
          setAvailability('error')
          return;
        }
        const payload = await res.json()
        if (isMounted)
          setAvailability(payload?.availableCount > 0 ? 'ready' : 'error');
      } catch {
        if (isMounted) {
          setAvailability('error')
        }
      }
    }
    void checkAvailability()
    return () => {
      isMounted = false
    };
  }, [account, isOpen]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }, [messages, isSending])

  const statusLabel =
    account === null
      ? language === 'ar'
        ? 'تسجيل الدخول مطلوب'
        : 'Sign-in required'
      : availability === 'ready'
        ? t('smart_companion.status.ready', {
            fallback: language === 'ar' ? 'المساعد جاهز' : 'Assistant online',
          })
        : availability === 'error'
          ? t('smart_companion.status.error', {
              fallback:
                language === 'ar'
                  ? 'المساعد غير متوفر'
                  : 'Assistant unavailable',
            })
          : t('common.loading');

  const typingLabel = useMemo(
    () =>
      t('smart_companion.typing', {
        fallback: language === 'ar' ? 'المساعد يكتب...' : 'Assistant is typing...',
      }),
    [language, t],
  )

  const handleSend = async (prompt?: string) => {
    if (!account || isSending || requestRef.current) return;
    const content = (prompt ?? input).trim()
    if (!content) return;

    setError(null)
    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content,
    }
    const conversation = [...messages, userMessage]
    setMessages(conversation)
    if (!prompt) {
      setInput('')
    }
    setIsSending(true)

    const controller = new AbortController()
    requestRef.current = controller;
    const timeout = setTimeout(() => controller.abort(), 95_000)
    try {
      const serialisedMessages = conversation
        .map(({ role, content }) => ({ role, content }))

      const response = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          messages: serialisedMessages,
          language,
        }),
        signal: controller.signal,
      });
      const payload = await response.json()
      if (requestRef.current !== controller) return;
      if (!response.ok || !payload?.reply) {
        throw new Error(payload?.error || 'Failed to respond');
      }

      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: normaliseAssistantReply(String(payload.reply), language),
      }
      setMessages((prev) => [...prev, assistantMessage])
    } catch (err) {
      if (requestRef.current !== controller) return;
      const message = err instanceof Error ? err.message : ''
      setError(interpretCompanionError(message, language))
    } finally {
      clearTimeout(timeout)
      if (requestRef.current === controller) {
        requestRef.current = null;
        setIsSending(false)
      }
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void handleSend()
  }

  const handlePromptClick = (prompt: string) => {
    setInput('')
    void handleSend(prompt)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void handleSend()
    }
  }

  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (isOpen) heading.current?.focus({ preventScroll: true })
  }, [isOpen])

  if (!isOpen) return null

  return (
    <Card id="platform-companion-panel" role="dialog" aria-labelledby="platform-companion-title"
      className="pointer-events-auto max-h-[calc(100dvh-6.5rem)] w-[min(860px,calc(100vw-2rem))] gap-0 overflow-y-auto overscroll-contain border-primary/20 bg-background/95 py-0 shadow-2xl backdrop-blur-xl">
          <div className='flex items-center justify-between gap-4 border-b border-border/60 px-5 py-4'>
            <div className="flex items-center gap-2">
              <span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary">
                <Bot className="size-5" />
              </span>
              <div className="text-sm">
                <h2 ref={heading} tabIndex={-1} id="platform-companion-title" className="font-semibold leading-tight text-base">{title}</h2>
                <p role="status" className="text-muted-foreground text-xs">{statusLabel}</p>
              </div>
            </div>
            <Button
              type='button'
              variant='ghost'
              size='icon-sm'
              aria-label={t('common.close')}
              onClick={onClose}
            >
              <X className="size-4" />
            </Button>
          </div>

          {!account ? (
            <div className='flex flex-col gap-3 px-5 py-4'>
              <p className='text-sm text-muted-foreground'>
                {account === undefined
                  ? t('common.loading')
                  : language === 'ar'
                    ? 'سجّل الدخول لبدء محادثة مع المساعد الزراعي.'
                    : 'Sign in to start a conversation with the agricultural assistant.'}
              </p>
              {account === null && (
                <Button asChild>
                  <Link href='/auth/login' onClick={onClose}>
                    {language === 'ar' ? 'تسجيل الدخول' : 'Sign in'}
                  </Link>
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className='mx-5 mt-3 rounded-2xl border border-lime-500/25 bg-lime-500/5 px-4 py-3 text-xs'>
                <p className='font-semibold text-lime-100'>
                  {language === 'ar'
                    ? 'إرشادات زراعية فورية'
                    : 'Instant agronomy pointers'}
                </p>
                <ul className='mt-2 space-y-1 text-[11px] text-lime-50/90'>
                  {agriHighlights.map((tip, index) => (
                    <li
                      key={`agri-tip-${index}`}
                      className='flex items-start gap-2'
                    >
                      <span className="mt-0.5 text-lime-300">•</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div
                ref={scrollRef}
                className='flex min-h-24 max-h-[45dvh] shrink-0 flex-col gap-3 overflow-y-auto px-5 py-4'
              >
                {messages
                  .filter(message => message.content)
                  .map(message => (
                    <div
                      key={message.id}
                      className={cn(
                        'flex flex-col gap-1 text-sm',
                        message.role === 'user'
                          ? direction === 'rtl'
                            ? 'items-start'
                            : 'items-end'
                          : direction === 'rtl'
                            ? 'items-end'
                            : 'items-start'
                      )}
                    >
                      <div
                        className={cn(
                          'flex items-center gap-1 text-xs text-muted-foreground',
                          message.role === 'user'
                            ? 'flex-row-reverse'
                            : 'flex-row'
                        )}
                      >
                        {message.role === 'user' ? (
                          <User className="size-3.5" />
                        ) : (
                          <Bot className="size-3.5" />
                        )}
                        <span>
                          {message.role === 'user'
                            ? language === 'ar'
                              ? 'أنت'
                              : 'You'
                            : assistantLabel}
                        </span>
                      </div>
                      <div
                        className={cn(
                          'min-w-0 max-w-full rounded-2xl px-3 py-2 text-sm shadow-sm ring-1 ring-border/60',
                          message.role === 'user'
                            ? 'bg-primary text-primary-foreground ring-primary/30'
                            : 'bg-muted/40 text-foreground dark:bg-muted/20'
                        )}
                      >
                        {message.role === 'assistant'
                          ? <AssistantReply text={normaliseAssistantReply(message.content, language)} language={language} />
                          : <p className='[overflow-wrap:anywhere] whitespace-pre-wrap leading-relaxed'>{message.content}</p>}
                      </div>
                    </div>
                  ))}
                {isSending && (
                  <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    <span>{typingLabel}</span>
                  </div>
                )}
              </div>

              <div className='flex flex-col gap-2 border-t border-border/60 px-5 py-4'>
                <div className='flex flex-wrap gap-2'>
                  {examples.map(prompt => (
                    <Button
                      key={prompt}
                      type='button'
                      variant='outline'
                      size='sm'
                      className='rounded-full border-dashed text-xs'
                      disabled={isSending}
                      onClick={() => handlePromptClick(prompt)}
                    >
                      {prompt}
                    </Button>
                  ))}
                </div>
                <form className='flex flex-col gap-2' onSubmit={handleSubmit}>
                  <Textarea
                    aria-label={placeholder}
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={placeholder}
                    disabled={isSending}
                    className="min-h-24 resize-none text-sm"
                  />
                  <div className='flex items-center justify-between gap-2'>
                    {error && (
                      <span role="alert" className="text-destructive text-xs">{error}</span>
                    )}
                    <Button
                      type='submit'
                      className='ms-auto'
                      aria-label={language === 'ar' ? 'إرسال الرسالة' : 'Send message'}
                      disabled={isSending || !input.trim()}
                    >
                      {isSending ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Send className="size-4" />
                      )}
                    </Button>
                  </div>
                </form>
              </div>
            </>
          )}
    </Card>
  )
}
