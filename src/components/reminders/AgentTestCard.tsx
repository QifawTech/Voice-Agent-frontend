import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Room, RoomEvent, Track } from "livekit-client";
import type { Participant, TranscriptionSegment } from "livekit-client";
import { Check, Mic, PhoneOff, Send, TriangleAlert } from "lucide-react";
import axios from "axios";
import {
  listPeople,
  listReminders,
  sendTestReminder,
  startTestCall,
  type TestSendResult,
} from "@/api/reminders";
import type { Agent, Person, Reminder } from "@/types/reminder";
import Button from "@/components/shared/Button";
import Field from "@/components/shared/Field";
import SegmentedControl from "@/components/shared/SegmentedControl";
import { Card, CardBody, CardHeader } from "@/components/shared/Card";
import { cn } from "@/lib/utils";
import { LANGUAGES } from "@/lib/constants";

const languageName = (code: string | null | undefined) =>
  LANGUAGES.find((l) => l.code === code)?.name ?? "English";

/**
 * Try a reminder before the person gets it.
 *
 * The problem: an owner sets up Amma's 9pm reminder and has no way to know
 * what she will hear, or whether the WhatsApp will arrive, until 21:00 — and
 * then it is her evening that finds out it was wrong.
 *
 * Two tests, both on a real reminder so the wording, language and voice are
 * exactly what she would get:
 *  - Hear the call: the agent rings this browser instead of her phone, so the
 *    voice can be heard before the phone line exists.
 *  - Send a test: one reminder through one channel, now.
 *
 * Neither is recorded. Saying "yes, I took it" on a test call does not tick
 * the real reminder, and a test send does not show up in the delivery log.
 */

type TestChannel = "call" | "whatsapp" | "email";

const CHANNEL_OPTIONS: { value: TestChannel; label: string }[] = [
  { value: "call", label: "Phone call" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "email", label: "Email" },
];

type CallState = "idle" | "connecting" | "live" | "ended";

interface Line {
  id: string;
  who: "agent" | "you";
  text: string;
}

function errorText(e: unknown, fallback: string): string {
  if (axios.isAxiosError(e) && typeof e.response?.data?.detail === "string") {
    return e.response.data.detail;
  }
  return e instanceof Error && e.message ? e.message : fallback;
}

export default function AgentTestCard({ agent }: { agent: Agent }) {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [reminderId, setReminderId] = useState("");

  // ---- Hear the call ----
  const roomRef = useRef<Room | null>(null);
  const [callState, setCallState] = useState<CallState>("idle");
  const [callError, setCallError] = useState<string | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [language, setLanguage] = useState<string | null>(null);
  const [micBlocked, setMicBlocked] = useState(false);

  // ---- Send a test ----
  const [channel, setChannel] = useState<TestChannel>("whatsapp");
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<TestSendResult | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listReminders(agent.id), listPeople(agent.id)])
      .then(([r, p]) => {
        if (cancelled) return;
        setReminders(r);
        setPeople(p);
        if (r.length) setReminderId(r[0].id);
      })
      .catch(() => {})
      .finally(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [agent.id]);

  // Leaving the page must hang up, or the agent keeps talking to nobody.
  useEffect(() => () => void roomRef.current?.disconnect(), []);

  const personFor = (r: Reminder | undefined) => people.find((p) => p.id === r?.person_id);
  const reminder = reminders.find((r) => r.id === reminderId);
  const person = personFor(reminder);

  const startCall = useCallback(async () => {
    if (!reminderId) return;
    setCallError(null);
    setLines([]);
    setCallState("connecting");
    try {
      const start = await startTestCall(agent.id, reminderId);
      setLanguage(start.language);

      const room = new Room();
      roomRef.current = room;

      room.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind === Track.Kind.Audio) {
          const el = track.attach();
          el.dataset.testCallAudio = "1";
          document.body.appendChild(el);
        }
      });
      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach().forEach((el) => el.remove());
      });
      room.on(
        RoomEvent.TranscriptionReceived,
        (segments: TranscriptionSegment[], participant?: Participant) => {
          const who = participant?.identity === room.localParticipant.identity ? "you" : "agent";
          setLines((prev) => {
            const next = [...prev];
            for (const seg of segments) {
              // Each segment is re-sent with more text as it is spoken, so it
              // replaces the line with the same id rather than adding one.
              const i = next.findIndex((l) => l.id === seg.id);
              const line = { id: seg.id, who, text: seg.text } as Line;
              if (i >= 0) next[i] = line;
              else next.push(line);
            }
            return next;
          });
        },
      );
      room.on(RoomEvent.Disconnected, () => {
        setCallState("ended");
        document.querySelectorAll("[data-test-call-audio]").forEach((el) => el.remove());
      });
      // The agent hangs up by leaving once the reminder is answered.
      room.on(RoomEvent.ParticipantDisconnected, () => {
        if (room.remoteParticipants.size === 0) void room.disconnect();
      });

      await room.connect(start.livekit_url, start.token);
      setCallState("live");
      // A blocked microphone should not end the test: the owner can still
      // hear exactly what the person would hear. The agent just will not hear
      // an answer, so it repeats the reminder once and hangs up, which is
      // what happens on a real call nobody answers.
      try {
        await room.localParticipant.setMicrophoneEnabled(true);
        setMicBlocked(false);
      } catch {
        setMicBlocked(true);
      }
    } catch (e) {
      roomRef.current?.disconnect();
      setCallError(errorText(e, "Could not start the test call."));
      setCallState("idle");
    }
  }, [agent.id, reminderId]);

  const endCall = useCallback(() => {
    void roomRef.current?.disconnect();
  }, []);

  async function sendTest() {
    if (!reminderId) return;
    setSending(true);
    setSendResult(null);
    setSendError(null);
    try {
      setSendResult(await sendTestReminder(agent.id, reminderId, channel));
    } catch (e) {
      setSendError(errorText(e, "Could not send the test."));
    } finally {
      setSending(false);
    }
  }

  const base = `/a/${agent.slug}`;

  return (
    <Card>
      <CardHeader
        title="Test this agent"
        subtitle="Hear the call or send one reminder now. Tests are never recorded and never tick a reminder."
      />
      <CardBody className="space-y-6 pt-4">
        {!loaded ? (
          <p className="text-sm text-text-muted">Loading reminders…</p>
        ) : reminders.length === 0 ? (
          <p className="text-sm text-text-muted">
            Add a reminder first, so the test has something real to say.{" "}
            <Link
              to={agent.type === "vasool" ? `${base}/invoices/new` : `${base}/reminders/new`}
              className="font-medium text-accent-light underline-offset-2 hover:underline"
            >
              {agent.type === "vasool" ? "Add an invoice" : "Add a reminder"}
            </Link>
          </p>
        ) : (
          <>
            <Field
              label="Which reminder"
              hint={
                person
                  ? `Spoken to ${person.name}, in ${languageName(person.language)}. That is the language the test uses.`
                  : undefined
              }
            >
              <select
                value={reminderId}
                onChange={(e) => setReminderId(e.target.value)}
                disabled={callState === "connecting" || callState === "live"}
                className="w-full"
              >
                {reminders.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                    {personFor(r) ? ` — ${personFor(r)!.name}` : ""}
                  </option>
                ))}
              </select>
            </Field>

            {/* ── Hear the call ── */}
            <div className="space-y-3 rounded-lg border border-border/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-text">Hear the call</p>
                  <p className="text-xs text-text-dim">
                    The agent rings this browser instead of a phone. Answer it the way{" "}
                    {person?.name ?? "they"} would. Needs your microphone.
                  </p>
                </div>
                {callState === "live" || callState === "connecting" ? (
                  <Button
                    type="button"
                    variant="secondary"
                    icon={<PhoneOff size={15} />}
                    onClick={endCall}
                    disabled={callState === "connecting"}
                  >
                    {callState === "connecting" ? "Ringing…" : "Hang up"}
                  </Button>
                ) : (
                  <Button type="button" variant="primary" icon={<Mic size={15} />} onClick={startCall}>
                    {callState === "ended" ? "Call again" : "Start test call"}
                  </Button>
                )}
              </div>

              {micBlocked && callState === "live" && (
                <p className="flex items-start gap-2 text-sm text-warning">
                  <TriangleAlert size={14} className="mt-0.5 shrink-0" />
                  Your microphone is blocked, so you can listen but the agent cannot hear you.
                  Allow the microphone in your browser to answer it.
                </p>
              )}

              {callError && (
                <p className="flex items-start gap-2 text-sm text-danger">
                  <TriangleAlert size={14} className="mt-0.5 shrink-0" />
                  {callError}
                </p>
              )}

              {(callState !== "idle" || lines.length > 0) && (
                <div className="space-y-1.5 rounded-ctl bg-bg/60 p-3 text-sm">
                  {lines.length === 0 ? (
                    <p className="text-text-dim">
                      {callState === "connecting"
                        ? "Starting the call…"
                        : callState === "live"
                          ? `Connected, speaking ${languageName(language)}. The reminder starts in a moment.`
                          : "The call ended before anything was said."}
                    </p>
                  ) : (
                    lines.map((l) => (
                      <p key={l.id} className={l.who === "agent" ? "text-text" : "text-text-muted"}>
                        <span className="mr-2 text-xs font-medium uppercase tracking-wide text-text-dim">
                          {l.who === "agent" ? "Agent" : "You"}
                        </span>
                        {l.text}
                      </p>
                    ))
                  )}
                  {callState === "ended" && lines.length > 0 && (
                    <p className="pt-1 text-xs text-text-dim">Call ended. Nothing was recorded.</p>
                  )}
                </div>
              )}
            </div>

            {/* ── Send a test ── */}
            <div className="space-y-3 rounded-lg border border-border/60 p-4">
              <div>
                <p className="text-sm font-medium text-text">Send a test</p>
                <p className="text-xs text-text-dim">
                  Sends this reminder once, now, to {person?.name ?? "this person"}, using the
                  details saved in{" "}
                  <Link
                    to={`/a/${agent.slug}/channels`}
                    className="font-medium text-accent hover:underline"
                  >
                    Channel config
                  </Link>
                  . A phone call needs the phone line.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <SegmentedControl
                  value={channel}
                  onChange={(v) => {
                    setChannel(v);
                    setSendResult(null);
                    setSendError(null);
                  }}
                  options={CHANNEL_OPTIONS}
                  aria-label="Channel to test"
                />
                <Button
                  type="button"
                  variant="primary"
                  icon={<Send size={15} />}
                  loading={sending}
                  onClick={sendTest}
                >
                  Send test
                </Button>
              </div>

              {sendError && <p className="text-sm text-danger">{sendError}</p>}
              {sendResult && (
                <p
                  className={cn(
                    "flex items-start gap-2 rounded-ctl border px-3 py-2 text-sm",
                    sendResult.status === "sent"
                      ? "border-success/30 bg-success/10 text-success"
                      : sendResult.status === "skipped"
                        ? "border-warning/30 bg-warning/10 text-warning"
                        : "border-danger/30 bg-danger/10 text-danger",
                  )}
                >
                  {sendResult.status === "sent" ? (
                    <Check size={14} className="mt-0.5 shrink-0" />
                  ) : (
                    <TriangleAlert size={14} className="mt-0.5 shrink-0" />
                  )}
                  <span>
                    {sendResult.status === "sent"
                      ? `Sent to ${sendResult.recipient}.`
                      : sendResult.status === "skipped"
                        ? `Not sent: ${sendResult.detail ?? "this channel is not set up."}`
                        : `Failed: ${sendResult.detail ?? "unknown error."}`}
                  </span>
                </p>
              )}
            </div>
          </>
        )}
      </CardBody>
    </Card>
  );
}
