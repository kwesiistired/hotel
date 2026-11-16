import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Appearance,
  Easing,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';

const publicEnv = typeof process !== 'undefined' && process.env ? process.env : {};
const API = publicEnv.EXPO_PUBLIC_API_URL || 'https://yjvwaxojsjmxevbeblhw.supabase.co/functions/v1/api';
const ANON = publicEnv.EXPO_PUBLIC_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlqdndheG9qc2pteGV2YmVibGh3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIxMzY0NDYsImV4cCI6MjEwNzcxMjQ0Nn0.Wr6VWGYCw5IHg9ZSvXlhxTyHCh1ZZ-W7CFbOu41FK3w';
const ROLES = ['admin', 'auditor', 'manager', 'receptionist', 'housekeeping', 'guest'];
let userToken = null;

const call = async (action, body = {}) => {
  const response = await fetch(API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: ANON,
      Authorization: `Bearer ${ANON}`,
      'x-user-token': userToken || '',
    },
    body: JSON.stringify({ action, ...body }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Something went wrong');
  return data;
};

const THEMES = {
  dark: {
    dark: true,
    bg: '#07111F',
    bgElevated: '#0A1727',
    card: '#0E2033',
    cardRaised: '#122940',
    line: '#1E3A55',
    text: '#F4F0E7',
    mute: '#91A7BA',
    accent: '#D8B36A',
    accentBright: '#F1D99F',
    accentSoft: '#2C2D28',
    focus: '#F0C978',
    input: '#091827',
    positive: '#63C69B',
    warning: '#E5B45D',
    danger: '#EB806D',
    occupied: '#D97864',
    toast: '#102A40',
    scrim: 'rgba(1, 8, 16, .74)',
    inkOnAccent: '#101A22',
  },
  light: {
    dark: false,
    bg: '#F3F5F7',
    bgElevated: '#E9EEF2',
    card: '#FFFFFF',
    cardRaised: '#F8FAFB',
    line: '#DCE5EB',
    text: '#102234',
    mute: '#6F8393',
    accent: '#9D762F',
    accentBright: '#B88C3D',
    accentSoft: '#F1E7D2',
    focus: '#B88C3D',
    input: '#F8FAFB',
    positive: '#26835D',
    warning: '#B17A22',
    danger: '#BB4B3D',
    occupied: '#BB5D4A',
    toast: '#102234',
    scrim: 'rgba(7, 17, 31, .42)',
    inkOnAccent: '#FFFFFF',
  },
};

const GOLD = '#D8B36A';
const FONT = Platform.select({ web: "'DM Sans', 'Segoe UI', system-ui, sans-serif", default: undefined });
const TITLE = Platform.select({ web: "Georgia, 'Times New Roman', serif", default: undefined });
const MONO = Platform.select({ web: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace", default: 'monospace' });
const REDUCED = Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false;
const NATIVE_DRIVER = Platform.OS !== 'web';
let C = THEMES.dark;
let S = null;
let pushToast = () => {};

const shadow = (theme = C, strength = 1) => theme.dark
  ? Platform.select({
      web: { boxShadow: `0 ${10 * strength}px ${32 * strength}px rgba(0, 0, 0, .24)` },
      default: { elevation: Math.max(2, Math.round(4 * strength)) },
    })
  : Platform.select({
      web: { boxShadow: `0 ${8 * strength}px ${24 * strength}px rgba(16, 34, 52, .08)` },
      default: { elevation: Math.max(1, Math.round(2 * strength)), shadowColor: '#102234', shadowOpacity: .08, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
    });

const notify = (message, kind = 'ok') => pushToast({ message, kind, id: Date.now() });
const initials = (name = '') => name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase() || '?';
const floorOf = (number) => {
  const parsed = parseInt(number, 10);
  return Number.isNaN(parsed) ? 0 : Math.floor(parsed / 100);
};
const formatDate = (value) => value ? value.slice(0, 16).replace('T', ' · ') : '—';
const greetingForHour = (date = new Date()) => {
  const hour = date.getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
};
const statusOf = (status) => ({
  available: { color: C.positive, label: 'Available' },
  occupied: { color: C.occupied, label: 'Occupied' },
  cleaning: { color: C.warning, label: 'Cleaning' },
}[status] || { color: C.positive, label: 'Available' });

function FadeIn({ children, delay = 0, from = 14, style }) {
  const progress = useRef(new Animated.Value(REDUCED ? 1 : 0)).current;
  useEffect(() => {
    if (REDUCED) return undefined;
    Animated.timing(progress, { toValue: 1, duration: 430, delay, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE_DRIVER }).start();
    return undefined;
  }, [delay, progress]);
  return <Animated.View style={[style, { opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>{children}</Animated.View>;
}

function Press({ children, onPress, style, disabled, lift = false, accessibilityLabel }) {
  const scale = useRef(new Animated.Value(1)).current;
  const animate = (value) => {
    if (REDUCED) return;
    Animated.spring(scale, { toValue: value, speed: 40, bounciness: 5, useNativeDriver: NATIVE_DRIVER }).start();
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => animate(.97)}
      onPressOut={() => animate(1)}
      onHoverIn={lift ? () => animate(1.025) : undefined}
      onHoverOut={lift ? () => animate(1) : undefined}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

function Pulse({ color = C.accent, size = 8 }) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (REDUCED) return undefined;
    const loop = Animated.loop(Animated.timing(progress, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE_DRIVER }));
    loop.start();
    return () => loop.stop();
  }, [progress]);
  return (
    <View style={{ width: size * 2.6, height: size * 2.6, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ position: 'absolute', width: size, height: size, borderRadius: size, backgroundColor: color, opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [.55, 0] }), transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 2.5] }) }] }} />
      <View style={{ width: size, height: size, borderRadius: size, backgroundColor: color }} />
    </View>
  );
}

function Orb({ size, color, top, left, dx, dy, duration }) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (REDUCED) return undefined;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(progress, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
      Animated.timing(progress, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [duration, progress]);
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', top, left, width: size, height: size, borderRadius: size, backgroundColor: color, transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) }, { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, dy] }) }] }} />;
}

function LogoMark({ compact = false }) {
  return <View style={[S.logoMark, compact && S.logoMarkCompact]}><Text style={[S.logoMarkText, compact && S.logoMarkTextCompact]}>H</Text></View>;
}

function Brand({ dark = true }) {
  return (
    <View style={S.brandLockup}>
      <LogoMark compact />
      <View>
        <Text style={[S.brandName, !dark && { color: C.text }]}>Hotel MS</Text>
        <Text style={[S.brandKicker, !dark && { color: C.mute }]}>PRIVATE HOUSE OPERATIONS</Text>
      </View>
    </View>
  );
}

function Toaster() {
  const [toast, setToast] = useState(null);
  const progress = useRef(new Animated.Value(0)).current;
  const timer = useRef(null);
  useEffect(() => {
    pushToast = (nextToast) => {
      setToast(nextToast);
      clearTimeout(timer.current);
      Animated.spring(progress, { toValue: 1, speed: 16, bounciness: 6, useNativeDriver: NATIVE_DRIVER }).start();
      timer.current = setTimeout(() => Animated.timing(progress, { toValue: 0, duration: 220, useNativeDriver: NATIVE_DRIVER }).start(), 3600);
    };
    return () => { pushToast = () => {}; clearTimeout(timer.current); };
  }, [progress]);
  if (!toast) return null;
  return (
    <Animated.View pointerEvents="none" style={[S.toast, shadow(C), { opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-18, 0] }) }] }]}>
      <View style={[S.toastRail, { backgroundColor: toast.kind === 'err' ? C.danger : C.positive }]} />
      <Text style={S.toastText}>{toast.message}</Text>
    </Animated.View>
  );
}

function Button({ label, onPress, kind = 'primary', small = false, full = false, busy = false, disabled = false }) {
  const buttonStyle = kind === 'ghost' ? S.buttonGhost : kind === 'danger' ? S.buttonDanger : kind === 'light' ? S.buttonLight : S.buttonPrimary;
  return (
    <Press disabled={busy || disabled} onPress={onPress} style={[S.button, buttonStyle, small && S.buttonSmall, full && { alignSelf: 'stretch' }, (busy || disabled) && { opacity: .5 }]}>
      <Text style={[S.buttonText, kind === 'ghost' && { color: C.text }, kind === 'danger' && { color: C.danger }, kind === 'light' && { color: '#102234' }, small && { fontSize: 12.5 }]}>{busy ? 'Working…' : label}</Text>
    </Press>
  );
}

function Field({ label, value, onChangeText, secure, onSubmitEditing, ...rest }) {
  const [visible, setVisible] = useState(false);
  const focus = useRef(new Animated.Value(0)).current;
  const setFocus = (valueToSet) => Animated.timing(focus, { toValue: valueToSet, duration: 160, useNativeDriver: false }).start();
  return (
    <View style={S.field}>
      <Text style={S.fieldLabel}>{label}</Text>
      <Animated.View style={[S.inputWrap, { borderColor: focus.interpolate({ inputRange: [0, 1], outputRange: [C.line, C.focus] }) }]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocus(1)}
          onBlur={() => setFocus(0)}
          onSubmitEditing={onSubmitEditing}
          secureTextEntry={secure && !visible}
          placeholderTextColor={C.mute}
          style={S.input}
          {...rest}
        />
        {secure ? <Pressable hitSlop={10} onPress={() => setVisible((current) => !current)}><Text style={S.inputAction}>{visible ? 'Hide' : 'Show'}</Text></Pressable> : null}
      </Animated.View>
    </View>
  );
}

function Panel({ title, note, children, delay = 0, action }) {
  return (
    <FadeIn delay={delay} style={[S.panel, shadow(C)]}>
      <View style={S.panelHeader}>
        <View style={{ flex: 1 }}><Text style={S.panelTitle}>{title}</Text>{note ? <Text style={S.panelNote}>{note}</Text> : null}</View>
        {action || null}
      </View>
      <View style={S.panelBody}>{children}</View>
    </FadeIn>
  );
}

function StatusPill({ status, compact = false }) {
  const current = statusOf(status);
  return <View style={[S.statusPill, { backgroundColor: current.color + '20' }, compact && { paddingVertical: 4, paddingHorizontal: 8 }]}><View style={[S.statusDot, { backgroundColor: current.color }]} /><Text style={[S.statusText, { color: current.color }]}>{current.label}</Text></View>;
}

function Empty({ message }) { return <Text style={S.empty}>{message}</Text>; }

function ThemeToggle({ mode, onToggle, darkSurface = false }) {
  return <Press onPress={onToggle} style={[S.themeToggle, darkSurface && { borderColor: 'rgba(255,255,255,.16)', backgroundColor: 'rgba(255,255,255,.06)' }]}><Text style={[S.themeToggleText, darkSurface && { color: '#F4F0E7' }]}>{mode === 'dark' ? '☼  Light' : '◐  Dark'}</Text></Press>;
}

const SECURITY_STEPS = [
  ['Password received', 'Sent over a protected connection'],
  ['Unique salt added', 'Different for every account'],
  ['Private server key', 'Kept outside the database'],
  ['Argon2id hashing', 'One-way, memory-hard protection'],
  ['Compared safely', 'Only the result is evaluated'],
];
const hex = (length) => Array.from({ length }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');

function SecurityFlow({ stage, result }) {
  const [salt] = useState(() => hex(8));
  const [finalHash] = useState(() => hex(42));
  const [liveHash, setLiveHash] = useState(() => hex(42));
  const settled = stage >= 5;
  useEffect(() => {
    if (stage < 3 || settled) return undefined;
    const interval = setInterval(() => setLiveHash(hex(42)), 70);
    return () => clearInterval(interval);
  }, [settled, stage]);
  const resultLabel = result === 'fail' ? ['Access denied', 'The credentials did not match'] : result === 'code' ? ['Second factor required', 'Your password was accepted'] : ['Access granted', 'Opening your private workspace'];
  const rows = [...SECURITY_STEPS, result ? resultLabel : ['Checking securely…', 'Waiting for the server']];
  const stateFor = (index) => {
    if (index < Math.min(stage, 5)) return 'done';
    if (index === 5) return result ? (result === 'fail' ? 'fail' : 'done') : stage >= 5 ? 'active' : 'todo';
    return index === stage ? 'active' : 'todo';
  };
  return (
    <View>
      {rows.map(([title, subtitle], index) => {
        const state = stateFor(index);
        const color = state === 'fail' ? C.danger : state === 'done' ? C.positive : state === 'active' ? C.focus : C.line;
        return <View key={title} style={[S.securityStep, state === 'todo' && { opacity: .38 }]}><View style={[S.stepIcon, { borderColor: color, backgroundColor: state === 'done' || state === 'fail' ? color : 'transparent' }]}>{state === 'active' ? <Pulse color={color} size={5} /> : state === 'done' || state === 'fail' ? <Text style={S.stepCheck}>{state === 'fail' ? '×' : '✓'}</Text> : null}</View><View style={{ flex: 1 }}><Text style={[S.stepTitle, state === 'fail' && { color: C.danger }]}>{title}</Text><Text style={S.stepSubtitle}>{subtitle}</Text></View></View>;
      })}
      <View style={S.hashCard}><View style={S.hashChips}><Text style={S.hashChip}>salt  {stage >= 1 ? salt : '········'}</Text><Text style={S.hashChip}>server key  ••••••••</Text></View><Text numberOfLines={2} style={[S.hashValue, settled && { color: result === 'fail' ? C.danger : C.positive }]}>{stage < 3 ? '· · · · · · · · · · · · · · · ·' : settled ? finalHash : liveHash}</Text></View>
      <Text style={S.securityCaption}>Your password is never stored in the app or shown to the server interface.</Text>
    </View>
  );
}

function Login({ mode, onToggleTheme, onLogin }) {
  const { width } = useWindowDimensions();
  const wide = width >= 880;
  const [form, setForm] = useState({ email: '', password: '', full_name: '', code: '' });
  const [registering, setRegistering] = useState(false);
  const [needCode, setNeedCode] = useState(false);
  const [showFlow, setShowFlow] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [flow, setFlow] = useState(null);
  const shake = useRef(new Animated.Value(0)).current;
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const update = (key) => (value) => setForm((current) => ({ ...current, [key]: value }));
  const view = registering ? 'register' : needCode ? 'code' : 'login';
  const fail = (message) => {
    setError(message);
    if (!REDUCED) Animated.sequence([8, -8, 5, -5, 0].map((value) => Animated.timing(shake, { toValue: value, duration: 55, useNativeDriver: NATIVE_DRIVER }))).start();
  };
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    const animate = showFlow && !registering;
    try {
      const request = (registering ? call('register', form) : call('login', form)).then((result) => ({ result }), (requestError) => ({ requestError }));
      if (animate) {
        setFlow({ stage: 0, result: null });
        for (let step = 1; step <= 4; step += 1) {
          await new Promise((resolve) => setTimeout(resolve, REDUCED ? 80 : step === 4 ? 720 : 420));
          if (alive.current) setFlow({ stage: step, result: null });
        }
        await new Promise((resolve) => setTimeout(resolve, REDUCED ? 80 : 420));
        if (alive.current) setFlow({ stage: 5, result: null });
      }
      const outcome = await request;
      if (animate) {
        if (alive.current) setFlow({ stage: 5, result: outcome.requestError ? 'fail' : outcome.result.need_code ? 'code' : 'ok' });
        await new Promise((resolve) => setTimeout(resolve, REDUCED ? 80 : 900));
      }
      if (!alive.current) return;
      setFlow(null);
      if (outcome.requestError) fail(outcome.requestError.message);
      else if (registering) { setRegistering(false); notify('Guest account created. Welcome to Hotel MS.'); }
      else if (outcome.result.need_code) setNeedCode(true);
      else { userToken = outcome.result.token; onLogin(); return; }
    } catch (requestError) { setFlow(null); fail(requestError.message); }
    if (alive.current) setBusy(false);
  };
  const title = flow ? 'Verifying your stay' : { register: 'Create a guest profile', code: 'Enter your security code', login: 'Welcome back' }[view];
  const subtitle = flow ? 'A private, server-side check is in progress.' : { register: 'Reserve a room and keep every detail in one place.', code: 'Open your authenticator app and enter the current 6-digit code.', login: 'The quiet command centre for your property.' }[view];
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'android' ? 'height' : undefined}>
      <ScrollView contentContainerStyle={[S.loginPage, wide && { flexDirection: 'row' }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={[S.loginHero, wide ? { flex: 1.06 } : { minHeight: 430 }]}>
          <Orb size={360} color="rgba(216,179,106,.12)" top={-130} left={-90} dx={52} dy={40} duration={7000} />
          <Orb size={240} color="rgba(72,126,164,.18)" top={wide ? 430 : 80} left={wide ? 330 : 220} dx={-38} dy={-52} duration={9000} />
          <View style={S.loginHeroContent}><FadeIn from={22}><Brand /><View style={S.heroRule} /><Text style={[S.heroTitle, !wide && { fontSize: 36, lineHeight: 43 }]}>A better stay{ '\n' }starts behind{ '\n' }the scenes.</Text><Text style={S.heroSubtitle}>A composed workspace for rooms, guests, service and every detail that makes a hotel feel effortless.</Text></FadeIn>{wide ? <View style={S.heroHighlights}>{['A single view of the property', 'Access matched to each role', 'Security you can explain'].map((highlight, index) => <FadeIn key={highlight} delay={280 + index * 110} from={16}><View style={S.heroHighlight}><View style={S.highlightMark}><Text style={S.highlightMarkText}>{String(index + 1).padStart(2, '0')}</Text></View><Text style={S.heroHighlightText}>{highlight}</Text></View></FadeIn>)}</View> : null}</View>
        </View>
        <View style={[S.loginAside, wide && { flex: .94 }]}><View style={S.loginTheme}><ThemeToggle mode={mode} onToggle={onToggleTheme} /></View><FadeIn delay={120} style={{ width: '100%', maxWidth: 430 }}><Animated.View style={[S.loginCard, shadow(C, 1.25), { transform: [{ translateX: shake }] }]}><FadeIn key={flow ? 'flow' : view} from={9}><Text style={S.eyebrow}>HOTEL MS / {flow ? 'SECURE ENTRY' : registering ? 'GUEST ARRIVAL' : 'PRIVATE ACCESS'}</Text><Text style={S.loginTitle}>{title}</Text><Text style={S.loginSubtitle}>{subtitle}</Text>{flow ? <SecurityFlow stage={flow.stage} result={flow.result} /> : <View>{error ? <View style={S.errorBox}><Text style={S.errorText}>{error}</Text></View> : null}{registering ? <Field label="Full name" value={form.full_name} onChangeText={update('full_name')} onSubmitEditing={submit} /> : null}<Field label="Email address" value={form.email} onChangeText={update('email')} autoCapitalize="none" keyboardType="email-address" onSubmitEditing={submit} /><Field label="Password" value={form.password} onChangeText={update('password')} secure onSubmitEditing={submit} placeholder={registering ? 'At least 10 characters' : undefined} />{needCode && !registering ? <Field label="Authenticator code" value={form.code} onChangeText={(value) => update('code')(value.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" placeholder="6 digits" maxLength={6} onSubmitEditing={submit} /> : null}<Button full busy={busy} label={registering ? 'Create guest account' : needCode ? 'Verify and enter' : 'Enter workspace'} onPress={submit} /><Pressable onPress={() => { setRegistering((current) => !current); setNeedCode(false); setError(''); }}><Text style={S.loginLink}>{registering ? 'I already have an account' : 'Staying with us? Create a guest account'}</Text></Pressable>{!registering ? <Pressable onPress={() => setShowFlow((current) => !current)} style={S.flowToggle}><View style={[S.toggleTrack, showFlow && { backgroundColor: C.accent }]}><View style={[S.toggleKnob, showFlow && { left: 16 }]} /></View><Text style={S.flowToggleText}>Show security steps while signing in</Text></Pressable> : null}</View>}</FadeIn></Animated.View></FadeIn><Text style={S.loginFooter}>Hotel MS · discreet operations for modern stays</Text></View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function RoomDrawer({ room, canBook, onClose, onBook }) {
  const { width } = useWindowDimensions();
  const wide = width >= 720;
  const progress = useRef(new Animated.Value(0)).current;
  const [nights, setNights] = useState(2);
  useEffect(() => { Animated.spring(progress, { toValue: room ? 1 : 0, speed: 14, bounciness: 4, useNativeDriver: NATIVE_DRIVER }).start(); }, [progress, room]);
  const previous = useRef(room);
  if (room) previous.current = room;
  const currentRoom = room || previous.current;
  if (!currentRoom) return null;
  const currentStatus = statusOf(currentRoom.status);
  const today = new Date().toISOString().slice(0, 10);
  const checkout = new Date(Date.now() + nights * 864e5).toISOString().slice(0, 10);
  const transform = wide ? { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [420, 0] }) } : { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [460, 0] }) };
  return <View pointerEvents={room ? 'auto' : 'none'} style={StyleSheet.absoluteFill}><Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: C.scrim, opacity: progress }]}><Pressable style={{ flex: 1 }} onPress={onClose} /></Animated.View><Animated.View style={[S.drawer, shadow(C, 1.3), wide ? { right: 0, top: 0, bottom: 0, width: 390 } : { left: 0, right: 0, bottom: 0, borderTopLeftRadius: 30, borderTopRightRadius: 30 }, { transform }]}><View style={S.drawerTop}><StatusPill status={currentRoom.status} /><Pressable hitSlop={12} onPress={onClose}><Text style={S.drawerClose}>×</Text></Pressable></View><Text style={S.drawerKicker}>ROOM / {floorOf(currentRoom.number) || 'GROUND'} FLOOR</Text><Text style={S.drawerNumber}>{currentRoom.number}</Text><Text style={S.drawerType}>{currentRoom.type} room · private inventory</Text><View style={S.drawerPrice}><Text style={S.drawerPriceNumber}>${currentRoom.price}</Text><Text style={S.drawerPriceUnit}>per night</Text></View>{currentRoom.status === 'available' && canBook ? <View><Text style={S.fieldLabel}>Length of stay</Text><View style={S.stepper}><Press onPress={() => setNights(Math.max(1, nights - 1))} style={S.stepButton}><Text style={S.stepButtonText}>−</Text></Press><Text style={S.stepValue}>{nights} {nights === 1 ? 'night' : 'nights'}</Text><Press onPress={() => setNights(Math.min(14, nights + 1))} style={S.stepButton}><Text style={S.stepButtonText}>+</Text></Press></View><Text style={S.panelNote}>{today} → {checkout}</Text><View style={S.totalRow}><Text style={S.bodyText}>Estimated total</Text><Text style={S.totalValue}>${currentRoom.price * nights}</Text></View><Button full label={`Reserve ${nights} ${nights === 1 ? 'night' : 'nights'}`} onPress={() => onBook(currentRoom, nights, today, checkout)} /></View> : <View style={S.drawerNotice}><Text style={S.drawerNoticeTitle}>{currentRoom.status === 'available' ? 'Sign in to reserve' : 'Not available right now'}</Text><Text style={S.panelNote}>{currentRoom.status === 'available' ? 'A guest or staff account can create a booking from the room record.' : 'The room will return to the available inventory when service is complete.'}</Text></View>}</Animated.View></View>;
}

function Rooms({ data, selectedRoom, setSelectedRoom }) {
  const { width } = useWindowDimensions();
  const wide = width >= 720;
  const [filter, setFilter] = useState('all');
  const [type, setType] = useState('all');
  const [query, setQuery] = useState('');
  const total = data.rooms.length;
  const count = (status) => data.rooms.filter((room) => room.status === status).length;
  const occupancy = total ? Math.round((count('occupied') * 100) / total) : 0;
  const bar = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(bar, { toValue: occupancy, duration: REDUCED ? 0 : 850, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [bar, occupancy]);
  const types = ['all', ...Array.from(new Set(data.rooms.map((room) => room.type)))];
  const filteredRooms = data.rooms.filter((room) => (filter === 'all' || room.status === filter) && (type === 'all' || room.type === type) && (!query || String(room.number).includes(query.trim())));
  const floors = {};
  filteredRooms.forEach((room) => { const floor = floorOf(room.number); floors[floor] = floors[floor] || []; floors[floor].push(room); });
  const floorKeys = Object.keys(floors).sort((first, second) => first - second);
  const segments = [['all', 'All', total], ['available', 'Ready', count('available')], ['occupied', 'Occupied', count('occupied')], ['cleaning', 'Cleaning', count('cleaning')]];
  return <View><FadeIn style={[S.dashboardHero, shadow(C, 1.1)]}><View style={S.dashboardHeroCopy}><Text style={S.eyebrow}>THE PROPERTY / LIVE VIEW</Text><Text style={S.dashboardTitle}>{greetingForHour()}, the house is ready.</Text><Text style={S.dashboardSubtitle}>A clear view of today’s room inventory, service rhythm and the moments that need your attention.</Text><View style={S.heroMeta}><View style={S.metaDot}><Pulse color={C.positive} size={6} /></View><Text style={S.heroMetaText}>Live property status · updated just now</Text></View></View><View style={S.dashboardHeroAside}><Text style={S.heroAsideLabel}>TODAY’S OCCUPANCY</Text><Text style={S.heroAsideNumber}>{occupancy}<Text style={S.heroAsidePercent}>%</Text></Text><View style={S.heroProgress}><Animated.View style={[S.heroProgressFill, { width: bar.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) }]} /></View><Text style={S.heroAsideNote}>{count('occupied')} of {total} rooms occupied</Text></View></FadeIn><View style={S.statGrid}>{[['Ready to sell', count('available'), C.positive, 'Rooms available now'], ['In-house', count('occupied'), C.occupied, 'Guests checked in'], ['In service', count('cleaning'), C.warning, 'Rooms with open tasks'], ['Total inventory', total, C.accent, 'Rooms in the house']].map(([label, value, color, note], index) => <FadeIn key={label} delay={60 + index * 50} style={[S.statCard, shadow(C, .7)]}><View style={[S.statAccent, { backgroundColor: color }]} /><Text style={S.statLabel}>{label}</Text><Text style={S.statNumber}>{value}</Text><Text style={S.statNote}>{note}</Text></FadeIn>)}</View><FadeIn delay={150} style={S.roomToolbar}><View style={S.segmented}>{segments.map(([key, label, value]) => <Press key={key} onPress={() => setFilter(key)} style={[S.segmentedItem, filter === key && S.segmentedItemActive]}><Text style={[S.segmentedText, filter === key && { color: C.inkOnAccent }]}>{label} <Text style={{ opacity: .7 }}>{value}</Text></Text></Press>)}</View><View style={S.searchWrap}><Text style={S.searchIcon}>⌕</Text><TextInput value={query} onChangeText={setQuery} placeholder="Search room" placeholderTextColor={C.mute} style={S.searchInput} keyboardType="number-pad" /></View></FadeIn><FadeIn delay={190} style={S.typeFilters}>{types.map((roomType) => <Press key={roomType} onPress={() => setType(roomType)} style={[S.typeFilter, type === roomType && S.typeFilterActive]}><Text style={[S.typeFilterText, type === roomType && { color: C.accent }]}>{roomType === 'all' ? 'All room types' : roomType}</Text></Press>)}</FadeIn><View key={`${filter}-${type}-${query}`}>{floorKeys.map((floor, floorIndex) => <FadeIn key={floor} delay={floorIndex * 80} style={S.floorBlock}><View style={S.floorHeading}><Text style={S.floorTitle}>{floor === '0' ? 'Ground floor' : `Floor ${floor}`}</Text><View style={S.floorLine} /><Text style={S.panelNote}>{floors[floor].length} {floors[floor].length === 1 ? 'room' : 'rooms'}</Text></View><View style={S.roomGrid}>{floors[floor].sort((first, second) => String(first.number).localeCompare(String(second.number), undefined, { numeric: true })).map((room, roomIndex) => { const roomStatus = statusOf(room.status); return <FadeIn key={room.id} delay={Math.min(roomIndex, 8) * 35} from={10} style={wide ? { width: 178 } : { width: '47.5%' }}><Press lift onPress={() => setSelectedRoom(room.id)} style={[S.roomCard, shadow(C, .65), selectedRoom === room.id && { borderColor: C.focus, backgroundColor: C.cardRaised }]}><View style={[S.roomCardTopline, { backgroundColor: roomStatus.color }]} /><View style={S.roomCardHeader}><Text style={S.roomNumber}>{room.number}</Text>{room.status === 'available' ? <Pulse color={roomStatus.color} size={6} /> : <View style={[S.statusDot, { backgroundColor: roomStatus.color }]} />}</View><Text style={S.roomType}>{room.type}</Text><Text style={S.roomPrice}>${room.price}<Text style={S.roomUnit}> / night</Text></Text><Text style={[S.roomStatus, { color: roomStatus.color }]}>{roomStatus.label}</Text></Press></FadeIn>; })}</View></FadeIn>)}{floorKeys.length === 0 ? <Empty message="No rooms match these filters." /> : null}</View></View>;
}

function People({ data, act }) {
  const [openUser, setOpenUser] = useState(null);
  const [form, setForm] = useState({ full_name: '', email: '', password: '', role: 'receptionist' });
  const isStaffAdmin = data.me.role === 'admin' || data.me.role === 'auditor';
  return <View><Panel title="The people behind the house" note={data.me.role === 'auditor' ? 'Auditor access is read-focused. Admin accounts and role changes remain protected.' : 'Manage the team without losing a clean view of the guest ledger.'}>{data.users.map((person, index) => <FadeIn key={person.id} delay={Math.min(index, 10) * 35} from={8} style={S.listRow}><View style={S.avatar}><Text style={S.avatarText}>{initials(person.full_name)}</Text></View><View style={{ flex: 1, minWidth: 170 }}><Text style={S.strongText}>{person.full_name}</Text><Text style={S.panelNote}>{person.email}</Text></View><View style={S.roleBadge}><Text style={S.roleBadgeText}>{person.roles.name}</Text></View>{isStaffAdmin ? <View style={S.inlineActions}>{data.me.role === 'admin' ? <Button small kind="ghost" label={openUser === person.id ? 'Close' : 'Role'} onPress={() => setOpenUser(openUser === person.id ? null : person.id)} /> : null}<Button small kind="danger" label="Archive" onPress={() => ask(`Archive ${person.full_name}? Their record will be preserved.`, () => act('user.delete', { user_id: person.id }))} /></View> : null}{openUser === person.id ? <FadeIn from={-5} style={[S.roleChoices, { width: '100%' }]}>{ROLES.filter((role) => role !== person.roles.name).map((role) => <Press key={role} onPress={() => { setOpenUser(null); act('role.change', { user_id: person.id, role }); }} style={S.roleChoice}><Text style={S.roleChoiceText}>Make {role}</Text></Press>)}</FadeIn> : null}</FadeIn>)}</Panel>{isStaffAdmin ? <Panel title="Invite a staff member" note="Staff accounts are created with a role and a temporary password." delay={120}><Field label="Full name" value={form.full_name} onChangeText={(value) => setForm({ ...form, full_name: value })} /><Field label="Email address" value={form.email} onChangeText={(value) => setForm({ ...form, email: value })} autoCapitalize="none" keyboardType="email-address" /><Field label="Temporary password" value={form.password} onChangeText={(value) => setForm({ ...form, password: value })} secure placeholder="10+ characters" /><Text style={S.fieldLabel}>Access role</Text><View style={S.chipRow}>{ROLES.filter((role) => role !== 'guest').map((role) => <Press key={role} onPress={() => setForm({ ...form, role })} style={[S.chip, form.role === role && S.chipActive]}><Text style={[S.chipText, form.role === role && { color: C.inkOnAccent }]}>{role}</Text></Press>)}</View><Button label="Create staff account" onPress={() => act('user.create', form).then((ok) => ok && notify('Staff account created.'))} /></Panel> : null}</View>;
}

function Security({ data, load }) {
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState('');
  const [credentials, setCredentials] = useState(null);
  const [loadingCredentials, setLoadingCredentials] = useState(false);
  const fail = (error) => notify(error.message, 'err');
  const loadCredentials = () => { setLoadingCredentials(true); call('credentials.list').then(setCredentials).catch(fail).finally(() => setLoadingCredentials(false)); };
  return <View><Panel title="Two-factor authentication" note="A current code from your authenticator app adds a second lock to every login.">{data.me.totp ? <View style={S.secureStatus}><Pulse color={C.positive} size={6} /><View><Text style={[S.strongText, { color: C.positive }]}>Two-factor authentication is active.</Text><Text style={S.panelNote}>Your workspace is protected with a second factor.</Text></View></View> : setup ? <FadeIn from={12}><Text style={S.bodyText}>1. Scan this code with Google Authenticator, Authy or another compatible app.</Text><View style={S.qrBox}><QRCode value={setup.uri} size={184} /></View><Text style={S.bodyText}>2. Enter the 6-digit code to confirm setup.</Text><Field label="Authenticator code" value={code} onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" maxLength={6} /><Button label="Activate two-factor authentication" onPress={() => call('totp.enable', { code }).then(() => { setSetup(null); setCode(''); load(); notify('Two-factor authentication is now active.'); }).catch(fail)} /><Text style={[S.panelNote, { marginTop: 16 }]}>Can’t scan? Enter this setup key manually:</Text><Text selectable style={S.secretKey}>{setup.secret}</Text></FadeIn> : <Button label="Set up two-factor authentication" onPress={() => call('totp.setup').then(setSetup).catch(fail)} />}</Panel>{data.creds ? <Panel title="Credential security vault" note="A restricted audit view. Passwords are never stored in readable form." delay={110}><View style={S.chipRow}>{['Argon2id', 'Unique salts', 'Server-side secret'].map((label) => <View key={label} style={S.securityChip}><Text style={S.securityChipText}>{label}</Text></View>)}</View><View style={S.securityStatusBox}><Text style={S.fieldLabel}>SERVER SECRET STATUS</Text><View style={S.secureStatus}><Pulse color={credentials?.pepper_configured === false ? C.danger : C.positive} size={6} /><Text style={[S.strongText, { color: credentials?.pepper_configured === false ? C.danger : C.positive }]}>{credentials ? credentials.pepper_configured ? 'Configured on server · value hidden' : 'Not configured' : 'Status is checked when records load'}</Text></View><Text style={S.panelNote}>Only a short fingerprint is available for audit verification. The secret itself is never returned to the app.</Text>{credentials?.pepper_fingerprint ? <Text selectable style={S.fingerprint}>Fingerprint · {credentials.pepper_fingerprint}</Text> : null}</View><Text style={S.panelNote}>Credential records expose the stored hash and unique salt for audit purposes only. The backend applies HMAC-SHA256 before Argon2id.</Text><Button label={loadingCredentials ? 'Loading records…' : 'View credential records'} disabled={loadingCredentials} onPress={loadCredentials} />{credentials ? <View style={S.credentialsList}><Text style={S.strongText}>{credentials.users?.length || 0} account records · {credentials.algorithm}</Text>{(credentials.users || []).map((person, index) => <FadeIn key={person.id} delay={Math.min(index, 8) * 30} from={8} style={S.credentialRow}><Text style={S.strongText}>{person.full_name} · {person.roles?.name}</Text><Text style={S.panelNote}>{person.email}</Text><Text style={S.fieldLabel}>PASSWORD HASH</Text><Text selectable style={S.monoText}>{person.password_hash}</Text><Text style={[S.fieldLabel, { marginTop: 7 }]}>UNIQUE SALT</Text><Text selectable style={S.monoAccent}>{person.salt}</Text></FadeIn>)}</View> : null}</Panel> : null}</View>;
}

function Bookings({ data }) {
  return <Panel title={data.me.role === 'guest' ? 'Your stay ledger' : 'Booking ledger'} note="The dates and rooms that keep the house moving.">{data.bookings?.length ? data.bookings.map((booking, index) => <FadeIn key={booking.id} delay={Math.min(index, 10) * 35} from={8} style={S.listRow}><View style={S.bookingMark}><Text style={S.bookingMarkText}>{booking.rooms?.number}</Text></View><View style={{ flex: 1, minWidth: 155 }}><Text style={S.strongText}>Room {booking.rooms?.number}</Text><Text style={S.panelNote}>{booking.check_in} → {booking.check_out}</Text></View><View style={S.roleBadge}><Text style={S.roleBadgeText}>{booking.status}</Text></View></FadeIn>) : <Empty message="No bookings yet. Reserve an available room from the Rooms view." />}</Panel>;
}

function Tasks({ data, act }) {
  return <Panel title="Housekeeping rhythm" note="A small list of completed details makes a big difference to the guest experience.">{data.tasks?.length ? data.tasks.map((task, index) => <FadeIn key={task.id} delay={Math.min(index, 10) * 35} from={8} style={S.listRow}><View style={[S.taskMark, { backgroundColor: task.done ? C.positive : C.warning + '22', borderColor: task.done ? C.positive : C.warning }]}><Text style={{ color: task.done ? C.positive : C.warning, fontWeight: '900' }}>{task.done ? '✓' : '·'}</Text></View><Text style={[S.bodyText, { flex: 1 }, task.done && { color: C.mute, textDecorationLine: 'line-through' }]}>Room {task.rooms?.number}: {task.task}</Text>{task.done ? <Text style={[S.strongText, { color: C.positive }]}>Done</Text> : <Button small label="Mark done" onPress={() => act('task.done', { id: task.id })} />}</FadeIn>) : <Empty message="No housekeeping tasks are waiting." />}</Panel>;
}

function Restore({ data, act }) {
  return <Panel title="Restore points" note="Snapshots contain access rules only. Rooms, bookings and accounts are never changed by a restore."><Button label="Create restore point" onPress={() => act('config.snapshot').then((ok) => ok && notify('Restore point saved.'))} /><View style={{ marginTop: 14 }}>{data.snapshots?.length ? data.snapshots.map((snapshot, index) => <FadeIn key={snapshot.id} delay={Math.min(index, 10) * 35} from={8} style={S.listRow}><Text style={[S.bodyText, { flex: 1 }]}>Saved {formatDate(snapshot.created_at)}</Text><Button small kind="ghost" label="Restore rules" onPress={() => ask('Restore access rules to this point?', () => act('config.restore', { snapshot_id: snapshot.id }))} /></FadeIn>) : <Empty message="No restore points yet." />}</View></Panel>;
}

function Backups({ data, load }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  if (data.me.role !== 'admin') return <Empty message="Only an admin can open backups." />;
  if (!data.me.totp) return <Panel title="Two-factor required" note="Backups require a fresh authenticator code. Turn on two-factor authentication first." />;
  const run = async (action, payload, done) => {
    if (code.length !== 6) { notify('Enter your current 6-digit code first.', 'err'); return; }
    setBusy(true);
    try { const result = await call(action, { ...payload, code }); setCode(''); await load(); if (done) done(result); } catch (error) { notify(error.message, 'err'); }
    setBusy(false);
  };
  return <View><Panel title="Secure backups" note="Every action requires a fresh authenticator code and is written to the activity log."><Field label="Authenticator code" value={code} onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" maxLength={6} placeholder="6 digits" /><Button busy={busy} label="Create backup now" onPress={() => run('backup.create', {}, () => notify('Backup created and encrypted.'))} /></Panel><Panel title="Saved backups" delay={100}>{data.backups?.length ? data.backups.map((backup, index) => <FadeIn key={backup.id} delay={Math.min(index, 10) * 35} from={8} style={S.listRow}><View style={{ flex: 1, minWidth: 160 }}><Text style={S.strongText}>{formatDate(backup.created_at)}</Text><Text style={S.panelNote}>{backup.size_kb} KB{backup.created_by ? ` · by ${backup.created_by}` : ''}</Text></View><View style={S.inlineActions}><Button small kind="ghost" label="Download" disabled={busy} onPress={() => run('backup.download', { backup_id: backup.id }, (result) => Linking.openURL(result.url))} /><Button small kind="danger" label="Delete" disabled={busy} onPress={() => ask('Permanently delete this backup?', () => run('backup.delete', { backup_id: backup.id }, () => notify('Backup deleted.')))} /></View></FadeIn>) : <Empty message="No backups yet." />}</Panel></View>;
}

function Audit({ data }) {
  return <Panel title="Activity log" note="The latest actions across the property, kept for operational clarity.">{data.audit?.map((entry, index) => <FadeIn key={entry.id} delay={Math.min(index, 12) * 25} from={6} style={S.listRow}><Text style={[S.strongText, { minWidth: 135 }]}>{entry.action}</Text><Text style={[S.panelNote, { flex: 1 }]}>{entry.detail || ''}</Text><Text style={S.panelNote}>{formatDate(entry.at)}</Text></FadeIn>)}</Panel>;
}

function Nav({ items, active, onChange, vertical = false }) {
  return <View style={vertical ? S.navVertical : S.navHorizontal}>{items.map(([key, label, symbol]) => <Press key={key} onPress={() => onChange(key)} style={[S.navItem, active === key && S.navItemActive]}><Text style={[S.navSymbol, active === key && { color: C.accentBright }]}>{symbol}</Text><Text style={[S.navLabel, active === key && S.navLabelActive]}>{label}</Text></Press>)}</View>;
}

function Skeleton() {
  const progress = useRef(new Animated.Value(.45)).current;
  useEffect(() => { const loop = Animated.loop(Animated.sequence([Animated.timing(progress, { toValue: 1, duration: 850, useNativeDriver: NATIVE_DRIVER }), Animated.timing(progress, { toValue: .45, duration: 850, useNativeDriver: NATIVE_DRIVER })])); loop.start(); return () => loop.stop(); }, [progress]);
  return <View style={S.loading}><Animated.View style={{ opacity: progress, width: 300, gap: 13 }}><View style={[S.loadingLine, { width: '52%' }]} /><View style={[S.loadingLine, { width: '100%' }]} /><View style={[S.loadingLine, { width: '76%' }]} /></Animated.View><Text style={S.panelNote}>Preparing the house view…</Text></View>;
}

function ask(message, onYes) {
  if (Platform.OS === 'web') { if (window.confirm(message)) onYes(); return; }
  Alert.alert('Please confirm', message, [{ text: 'Cancel', style: 'cancel' }, { text: 'Yes', onPress: onYes }]);
}

function Home({ mode, onToggleTheme, onLogout }) {
  const { width } = useWindowDimensions();
  const wide = width >= 920;
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('rooms');
  const [selectedRoom, setSelectedRoom] = useState(null);
  const load = useCallback(() => call('overview').then(setData).catch((error) => notify(error.message, 'err')), []);
  useEffect(() => { load(); }, [load]);
  const act = (action, payload) => call(action, payload).then(() => load()).then(() => true).catch((error) => { notify(error.message, 'err'); return false; });
  if (!data) return <Skeleton />;
  const role = data.me.role;
  const items = [
    ['rooms', 'Overview', '⌂'],
    data.bookings && ['bookings', role === 'guest' ? 'My bookings' : 'Bookings', '▣'],
    data.tasks && ['tasks', 'Housekeeping', '✦'],
    data.users && ['people', 'People', '◌'],
    data.snapshots && ['restore', 'Restore points', '↺'],
    data.backups && role === 'admin' && ['backups', 'Backups', '◈'],
    data.audit && ['audit', 'Activity log', '≡'],
    ['security', 'Security', '⌁'],
  ].filter(Boolean);
  const pages = {
    rooms: <Rooms data={data} selectedRoom={selectedRoom} setSelectedRoom={setSelectedRoom} />,
    bookings: data.bookings && <Bookings data={data} />,
    tasks: data.tasks && <Tasks data={data} act={act} />,
    people: data.users && <People data={data} act={act} />,
    restore: data.snapshots && <Restore data={data} act={act} />,
    backups: data.backups && role === 'admin' && <Backups data={data} load={load} />,
    audit: data.audit && <Audit data={data} />,
    security: <Security data={data} load={load} />,
  };
  const activeItem = items.find((item) => item[0] === tab) || items[0];
  const content = pages[activeItem[0]] || <Empty message="You do not have access to this page." />;
  return <View style={[S.appShell, wide && { flexDirection: 'row' }]}><View style={[S.sidebar, wide ? { width: 270 } : { paddingBottom: 12 }]}><Orb size={250} color="rgba(216,179,106,.07)" top={-100} left={-80} dx={28} dy={28} duration={8000} /><View style={S.sidebarTop}><Brand /><View style={S.sidebarRule} /><View style={S.profileCard}><View style={S.profileAvatar}><Text style={S.profileAvatarText}>{initials(data.me.name)}</Text></View><View style={{ flex: 1 }}><Text style={S.profileName}>{data.me.name}</Text><Text style={S.profileRole}>{role}</Text></View><View style={S.profileLive}><Pulse color={C.positive} size={5} /></View></View></View>{wide ? <Nav vertical items={items} active={activeItem[0]} onChange={(next) => { setSelectedRoom(null); setTab(next); }} /> : <ScrollView horizontal showsHorizontalScrollIndicator={false}><Nav items={items} active={activeItem[0]} onChange={(next) => { setSelectedRoom(null); setTab(next); }} /></ScrollView>}<View style={wide ? S.sidebarBottom : S.mobileSidebarActions}><ThemeToggle mode={mode} onToggle={onToggleTheme} darkSurface /><Button small kind="light" label="Sign out" onPress={onLogout} /></View></View><View style={S.workspace}><View style={S.topbar}><View style={S.breadcrumb}><Text style={S.breadcrumbMuted}>HOTEL MS</Text><Text style={S.breadcrumbSlash}>/</Text><Text style={S.breadcrumbCurrent}>{activeItem[1].toUpperCase()}</Text></View><View style={S.topbarRight}><Text style={S.topbarDate}>{new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</Text><View style={S.topbarUser}><View style={S.topbarUserDot} /><Text style={S.topbarUserText}>{data.me.email}</Text></View></View></View><ScrollView style={{ flex: 1 }} contentContainerStyle={S.workspaceContent} showsVerticalScrollIndicator={false}><FadeIn from={10}><View style={S.pageHeader}><View><Text style={S.eyebrow}>PRIVATE HOUSE OPERATIONS</Text><Text style={S.pageTitle}>{activeItem[1]}</Text></View><View style={S.pageHeaderRule} /></View></FadeIn><View key={activeItem[0]}>{content}</View></ScrollView></View><RoomDrawer room={selectedRoom ? data.rooms.find((room) => room.id === selectedRoom) : null} canBook={role === 'guest' || !!data.bookings} onClose={() => setSelectedRoom(null)} onBook={(room, nights, checkIn, checkOut) => { setSelectedRoom(null); act('book', { room_id: room.id, check_in: checkIn, check_out: checkOut }).then((ok) => ok && notify(`Room ${room.number} reserved for ${nights} ${nights === 1 ? 'night' : 'nights'}.`)); }} /></View>;
}

const initialMode = () => {
  try {
    if (Platform.OS === 'web') {
      const saved = window.localStorage.getItem('hotelms-theme');
      if (saved === 'dark' || saved === 'light') return saved;
    }
  } catch (error) { return 'dark'; }
  return Appearance.getColorScheme() === 'light' ? 'light' : 'dark';
};

export default function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [mode, setMode] = useState(initialMode);
  C = THEMES[mode];
  S = makeStyles(C);
  const toggleTheme = () => setMode((current) => {
    const next = current === 'dark' ? 'light' : 'dark';
    try { if (Platform.OS === 'web') window.localStorage.setItem('hotelms-theme', next); } catch (error) { return next; }
    return next;
  });
  return <SafeAreaView style={S.root}>{authenticated ? <Home mode={mode} onToggleTheme={toggleTheme} onLogout={() => { userToken = null; setAuthenticated(false); }} /> : <Login mode={mode} onToggleTheme={toggleTheme} onLogin={() => setAuthenticated(true)} />}<Toaster /></SafeAreaView>;
}

function makeStyles(theme) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.bg },
    appShell: { flex: 1, backgroundColor: theme.bg },
    sidebar: { backgroundColor: theme.dark ? '#06101D' : '#102234', padding: 22, overflow: 'hidden' },
    sidebarTop: { zIndex: 1 },
    sidebarRule: { height: 1, backgroundColor: 'rgba(255,255,255,.1)', marginVertical: 22 },
    sidebarBottom: { marginTop: 'auto', paddingTop: 22, gap: 10, alignItems: 'flex-start', zIndex: 1 },
    mobileSidebarActions: { position: 'absolute', right: 16, top: 18, flexDirection: 'row', gap: 8, zIndex: 2 },
    workspace: { flex: 1, minWidth: 0, backgroundColor: theme.bg },
    workspaceContent: { paddingHorizontal: 36, paddingTop: 22, paddingBottom: 70, maxWidth: 1220, width: '100%' },
    topbar: { minHeight: 70, paddingHorizontal: 36, borderBottomWidth: 1, borderBottomColor: theme.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
    breadcrumb: { flexDirection: 'row', alignItems: 'center', gap: 9 },
    breadcrumbMuted: { color: theme.mute, fontFamily: MONO, fontSize: 10, letterSpacing: 1.1 },
    breadcrumbSlash: { color: theme.accent, fontFamily: MONO, fontSize: 11 },
    breadcrumbCurrent: { color: theme.text, fontFamily: MONO, fontSize: 10, letterSpacing: 1.1 },
    topbarRight: { flexDirection: 'row', alignItems: 'center', gap: 18 },
    topbarDate: { color: theme.mute, fontFamily: FONT, fontSize: 12 },
    topbarUser: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: 230 },
    topbarUserDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: theme.positive },
    topbarUserText: { color: theme.text, fontFamily: FONT, fontSize: 12 },
    brandLockup: { flexDirection: 'row', alignItems: 'center', gap: 11 },
    brandName: { color: '#F4F0E7', fontFamily: TITLE, fontWeight: '700', fontSize: 21, letterSpacing: .2 },
    brandKicker: { color: '#8097AA', fontFamily: MONO, fontSize: 7.5, letterSpacing: 1.1, marginTop: 3 },
    logoMark: { width: 54, height: 54, borderRadius: 18, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#F1D99F' },
    logoMarkCompact: { width: 36, height: 36, borderRadius: 12 },
    logoMarkText: { color: '#102234', fontFamily: TITLE, fontSize: 31, fontWeight: '800' },
    logoMarkTextCompact: { fontSize: 21 },
    profileCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,.055)', borderWidth: 1, borderColor: 'rgba(255,255,255,.09)', borderRadius: 16, padding: 11 },
    profileAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(216,179,106,.18)', alignItems: 'center', justifyContent: 'center' },
    profileAvatarText: { color: '#F1D99F', fontFamily: FONT, fontSize: 12, fontWeight: '800' },
    profileName: { color: '#F4F0E7', fontFamily: FONT, fontSize: 13, fontWeight: '700' },
    profileRole: { color: '#8097AA', fontFamily: FONT, fontSize: 11, textTransform: 'capitalize', marginTop: 2 },
    profileLive: { alignSelf: 'flex-start' },
    navVertical: { gap: 4, zIndex: 1 },
    navHorizontal: { flexDirection: 'row', gap: 5, zIndex: 1 },
    navItem: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 11, paddingHorizontal: 13, borderRadius: 12 },
    navItemActive: { backgroundColor: 'rgba(216,179,106,.15)', borderWidth: 1, borderColor: 'rgba(216,179,106,.25)' },
    navSymbol: { width: 17, color: '#8097AA', fontFamily: FONT, fontSize: 16, textAlign: 'center' },
    navLabel: { color: '#9BAFBD', fontFamily: FONT, fontSize: 13.5 },
    navLabelActive: { color: '#F1D99F', fontWeight: '700' },
    pageHeader: { flexDirection: 'row', alignItems: 'flex-end', gap: 18, marginBottom: 25 },
    pageHeaderRule: { height: 1, flex: 1, backgroundColor: theme.line, marginBottom: 8 },
    eyebrow: { color: theme.accent, fontFamily: MONO, fontSize: 10, letterSpacing: 1.25, fontWeight: '700', marginBottom: 8 },
    pageTitle: { color: theme.text, fontFamily: TITLE, fontSize: 34, fontWeight: '700', letterSpacing: -.4 },
    dashboardHero: { backgroundColor: theme.dark ? '#0E263B' : '#102B42', borderRadius: 24, padding: 28, marginBottom: 17, overflow: 'hidden', flexDirection: 'row', gap: 24, position: 'relative' },
    dashboardHeroCopy: { flex: 1, minWidth: 230 },
    dashboardTitle: { color: '#F4F0E7', fontFamily: TITLE, fontSize: 27, lineHeight: 33, fontWeight: '700', maxWidth: 510 },
    dashboardSubtitle: { color: '#A4B6C4', fontFamily: FONT, fontSize: 13.5, lineHeight: 21, marginTop: 10, maxWidth: 520 },
    heroMeta: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 25 },
    metaDot: { width: 15, height: 15, alignItems: 'center', justifyContent: 'center' },
    heroMetaText: { color: '#B8C8D1', fontFamily: MONO, fontSize: 10, letterSpacing: .4 },
    dashboardHeroAside: { width: 190, alignSelf: 'stretch', justifyContent: 'center', borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,.12)', paddingLeft: 24 },
    heroAsideLabel: { color: '#91A9B8', fontFamily: MONO, fontSize: 9, letterSpacing: 1 },
    heroAsideNumber: { color: '#F1D99F', fontFamily: TITLE, fontSize: 54, lineHeight: 62, fontWeight: '700', marginTop: 5 },
    heroAsidePercent: { fontFamily: FONT, fontSize: 20, color: '#F1D99F' },
    heroProgress: { height: 7, backgroundColor: 'rgba(255,255,255,.12)', borderRadius: 5, overflow: 'hidden', marginTop: 11 },
    heroProgressFill: { height: 7, borderRadius: 5, backgroundColor: GOLD },
    heroAsideNote: { color: '#91A9B8', fontFamily: FONT, fontSize: 11, marginTop: 8 },
    statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 23 },
    statCard: { flexGrow: 1, minWidth: 145, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.line, borderRadius: 17, padding: 16, overflow: 'hidden', position: 'relative' },
    statAccent: { position: 'absolute', top: 0, left: 0, right: 0, height: 3 },
    statLabel: { color: theme.mute, fontFamily: MONO, fontSize: 9.5, letterSpacing: .5, marginBottom: 10 },
    statNumber: { color: theme.text, fontFamily: TITLE, fontSize: 30, fontWeight: '700' },
    statNote: { color: theme.mute, fontFamily: FONT, fontSize: 11, marginTop: 6 },
    roomToolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 11, marginBottom: 12 },
    segmented: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: theme.card, borderWidth: 1, borderColor: theme.line, borderRadius: 13, padding: 4, flexGrow: 1 },
    segmentedItem: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 9 },
    segmentedItemActive: { backgroundColor: theme.dark ? theme.accent : '#102234' },
    segmentedText: { color: theme.text, fontFamily: FONT, fontSize: 12, fontWeight: '700' },
    searchWrap: { flexDirection: 'row', alignItems: 'center', minWidth: 150, maxWidth: 230, flexGrow: 1, borderWidth: 1, borderColor: theme.line, backgroundColor: theme.card, borderRadius: 13, paddingHorizontal: 12 },
    searchIcon: { color: theme.accent, fontSize: 22, marginRight: 6, marginTop: -3 },
    searchInput: { flex: 1, color: theme.text, fontFamily: FONT, fontSize: 13, paddingVertical: 10, ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : null) },
    typeFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 25 },
    typeFilter: { borderWidth: 1, borderColor: theme.line, borderRadius: 20, paddingVertical: 6, paddingHorizontal: 12 },
    typeFilterActive: { backgroundColor: theme.accentSoft, borderColor: theme.accent },
    typeFilterText: { color: theme.mute, fontFamily: FONT, fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
    floorBlock: { marginBottom: 24 },
    floorHeading: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
    floorTitle: { color: theme.text, fontFamily: TITLE, fontSize: 18, fontWeight: '700' },
    floorLine: { flex: 1, height: 1, backgroundColor: theme.line },
    roomGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 13 },
    roomCard: { backgroundColor: theme.card, borderWidth: 1, borderColor: theme.line, borderRadius: 17, padding: 15, paddingTop: 20, overflow: 'hidden' },
    roomCardTopline: { position: 'absolute', top: 0, left: 0, right: 0, height: 3 },
    roomCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    roomNumber: { color: theme.text, fontFamily: TITLE, fontSize: 28, fontWeight: '700' },
    roomType: { color: theme.mute, fontFamily: FONT, fontSize: 12, marginTop: 2, textTransform: 'capitalize' },
    roomPrice: { color: theme.text, fontFamily: FONT, fontSize: 14, fontWeight: '700', marginTop: 10 },
    roomUnit: { color: theme.mute, fontSize: 11, fontWeight: '400' },
    roomStatus: { fontFamily: MONO, fontSize: 10, marginTop: 10, letterSpacing: .2 },
    statusPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 5, paddingHorizontal: 9, borderRadius: 20, alignSelf: 'flex-start' },
    statusDot: { width: 7, height: 7, borderRadius: 4 },
    statusText: { fontFamily: FONT, fontSize: 11, fontWeight: '700' },
    panel: { backgroundColor: theme.card, borderWidth: 1, borderColor: theme.line, borderRadius: 19, padding: 22, marginBottom: 17 },
    panelHeader: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
    panelTitle: { color: theme.text, fontFamily: TITLE, fontSize: 21, fontWeight: '700' },
    panelNote: { color: theme.mute, fontFamily: FONT, fontSize: 12, lineHeight: 18, marginTop: 3 },
    panelBody: { marginTop: 17 },
    bodyText: { color: theme.text, fontFamily: FONT, fontSize: 14, lineHeight: 21 },
    strongText: { color: theme.text, fontFamily: FONT, fontSize: 13.5, fontWeight: '700' },
    empty: { color: theme.mute, fontFamily: FONT, fontSize: 13, paddingVertical: 12 },
    listRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 11, paddingVertical: 13, borderTopWidth: 1, borderTopColor: theme.line },
    avatar: { width: 39, height: 39, borderRadius: 20, backgroundColor: theme.accentSoft, alignItems: 'center', justifyContent: 'center' },
    avatarText: { color: theme.accent, fontFamily: FONT, fontSize: 12, fontWeight: '800' },
    roleBadge: { backgroundColor: theme.accentSoft, borderRadius: 18, paddingVertical: 5, paddingHorizontal: 10 },
    roleBadgeText: { color: theme.accent, fontFamily: MONO, fontSize: 10, textTransform: 'capitalize' },
    inlineActions: { flexDirection: 'row', gap: 7 },
    roleChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, paddingTop: 8 },
    roleChoice: { borderWidth: 1, borderColor: theme.line, borderRadius: 18, paddingVertical: 7, paddingHorizontal: 10 },
    roleChoiceText: { color: theme.text, fontFamily: FONT, fontSize: 11.5, fontWeight: '600' },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 15 },
    chip: { borderWidth: 1, borderColor: theme.line, borderRadius: 19, paddingVertical: 8, paddingHorizontal: 13 },
    chipActive: { backgroundColor: theme.dark ? theme.accent : '#102234', borderColor: theme.dark ? theme.accent : '#102234' },
    chipText: { color: theme.text, fontFamily: FONT, fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
    bookingMark: { width: 42, height: 42, borderRadius: 13, backgroundColor: theme.bgElevated, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.line },
    bookingMarkText: { color: theme.accent, fontFamily: TITLE, fontSize: 17, fontWeight: '700' },
    taskMark: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    secureStatus: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    securityChip: { backgroundColor: theme.accentSoft, borderRadius: 18, paddingVertical: 7, paddingHorizontal: 11 },
    securityChipText: { color: theme.accent, fontFamily: MONO, fontSize: 10 },
    securityStatusBox: { borderWidth: 1, borderColor: theme.line, borderRadius: 14, padding: 14, marginBottom: 14 },
    fingerprint: { color: theme.accent, fontFamily: MONO, fontSize: 11, marginTop: 8 },
    credentialsList: { marginTop: 14 },
    credentialRow: { borderTopWidth: 1, borderTopColor: theme.line, paddingVertical: 13, gap: 5 },
    monoText: { color: theme.text, fontFamily: MONO, fontSize: 10, lineHeight: 16 },
    monoAccent: { color: theme.accent, fontFamily: MONO, fontSize: 10 },
    qrBox: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 15, borderWidth: 1, borderColor: theme.line, alignSelf: 'flex-start', marginVertical: 14 },
    secretKey: { color: theme.accent, fontFamily: MONO, fontSize: 17, letterSpacing: 1, marginTop: 6 },
    field: { marginBottom: 14 },
    fieldLabel: { color: theme.mute, fontFamily: MONO, fontSize: 9.5, letterSpacing: .8, fontWeight: '700', marginBottom: 6 },
    inputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.input, borderWidth: 1.4, borderRadius: 11, paddingHorizontal: 13 },
    input: { flex: 1, color: theme.text, fontFamily: FONT, fontSize: 14, paddingVertical: 12, ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : null) },
    inputAction: { color: theme.accent, fontFamily: FONT, fontSize: 12, fontWeight: '700' },
    button: { borderRadius: 11, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start', paddingVertical: 13, paddingHorizontal: 19 },
    buttonPrimary: { backgroundColor: theme.dark ? theme.accent : '#102234' },
    buttonGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: theme.line },
    buttonDanger: { backgroundColor: theme.danger + '17', borderWidth: 1, borderColor: theme.danger + '55' },
    buttonLight: { backgroundColor: '#F4F0E7' },
    buttonSmall: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 9 },
    buttonText: { color: theme.dark ? theme.inkOnAccent : '#F4F0E7', fontFamily: FONT, fontSize: 13.5, fontWeight: '800' },
    themeToggle: { borderWidth: 1, borderColor: theme.line, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: theme.card, alignSelf: 'flex-start' },
    themeToggleText: { color: theme.text, fontFamily: FONT, fontSize: 11.5, fontWeight: '700' },
    toast: { position: 'absolute', top: 18, alignSelf: 'center', maxWidth: '92%', flexDirection: 'row', alignItems: 'center', backgroundColor: theme.toast, borderRadius: 13, overflow: 'hidden', paddingRight: 16, zIndex: 20 },
    toastRail: { width: 4, alignSelf: 'stretch', marginRight: 13 },
    toastText: { color: '#F4F0E7', fontFamily: FONT, fontSize: 13, paddingVertical: 13 },
    loginPage: { flexGrow: 1, backgroundColor: theme.bg },
    loginHero: { backgroundColor: '#06101D', padding: 48, justifyContent: 'center', overflow: 'hidden' },
    loginHeroContent: { maxWidth: 620, zIndex: 1 },
    heroRule: { width: 48, height: 1, backgroundColor: GOLD, marginTop: 45, marginBottom: 26 },
    heroTitle: { color: '#F4F0E7', fontFamily: TITLE, fontSize: 52, lineHeight: 57, fontWeight: '700', letterSpacing: -1 },
    heroSubtitle: { color: '#9BAFBD', fontFamily: FONT, fontSize: 16, lineHeight: 25, maxWidth: 470, marginTop: 18 },
    heroHighlights: { marginTop: 42, gap: 15 },
    heroHighlight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    highlightMark: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(216,179,106,.5)', alignItems: 'center', justifyContent: 'center' },
    highlightMarkText: { color: '#F1D99F', fontFamily: MONO, fontSize: 9 },
    heroHighlightText: { color: '#D8E1E5', fontFamily: FONT, fontSize: 13.5 },
    loginAside: { padding: 30, paddingTop: 78, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.bg, position: 'relative' },
    loginTheme: { position: 'absolute', top: 18, right: 20, zIndex: 5 },
    loginCard: { backgroundColor: theme.card, borderWidth: 1, borderColor: theme.line, borderRadius: 22, padding: 27 },
    loginTitle: { color: theme.text, fontFamily: TITLE, fontSize: 29, fontWeight: '700' },
    loginSubtitle: { color: theme.mute, fontFamily: FONT, fontSize: 13, lineHeight: 19, marginTop: 6, marginBottom: 22 },
    errorBox: { backgroundColor: theme.danger + '17', borderWidth: 1, borderColor: theme.danger + '55', borderRadius: 10, padding: 11, marginBottom: 15 },
    errorText: { color: theme.danger, fontFamily: FONT, fontSize: 13 },
    loginLink: { color: theme.accent, fontFamily: FONT, fontSize: 12.5, fontWeight: '700', textAlign: 'center', marginTop: 17 },
    flowToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 20 },
    toggleTrack: { width: 34, height: 18, borderRadius: 10, backgroundColor: theme.line, justifyContent: 'center' },
    toggleKnob: { position: 'absolute', left: 2, width: 14, height: 14, borderRadius: 8, backgroundColor: '#FFFFFF' },
    flowToggleText: { color: theme.mute, fontFamily: FONT, fontSize: 11 },
    loginFooter: { color: theme.mute, fontFamily: MONO, fontSize: 9, letterSpacing: .6, marginTop: 22, textAlign: 'center' },
    securityStep: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 6 },
    stepIcon: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.7, alignItems: 'center', justifyContent: 'center' },
    stepCheck: { color: '#06101D', fontSize: 12, fontWeight: '900' },
    stepTitle: { color: theme.text, fontFamily: FONT, fontSize: 12.5, fontWeight: '700' },
    stepSubtitle: { color: theme.mute, fontFamily: FONT, fontSize: 10.5, marginTop: 1 },
    hashCard: { backgroundColor: theme.input, borderWidth: 1, borderColor: theme.line, borderRadius: 12, padding: 12, marginTop: 11 },
    hashChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 9 },
    hashChip: { color: theme.text, fontFamily: MONO, fontSize: 9.5, borderWidth: 1, borderColor: theme.line, borderRadius: 6, paddingVertical: 4, paddingHorizontal: 6 },
    hashValue: { color: theme.accent, fontFamily: MONO, fontSize: 10.5, letterSpacing: .45, lineHeight: 16 },
    securityCaption: { color: theme.mute, fontFamily: FONT, fontSize: 10, lineHeight: 15, marginTop: 10 },
    drawer: { position: 'absolute', backgroundColor: theme.card, borderWidth: 1, borderColor: theme.line, padding: 28, zIndex: 10 },
    drawerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 21 },
    drawerClose: { color: theme.mute, fontSize: 29, lineHeight: 29 },
    drawerKicker: { color: theme.accent, fontFamily: MONO, fontSize: 9, letterSpacing: 1.1 },
    drawerNumber: { color: theme.text, fontFamily: TITLE, fontSize: 66, lineHeight: 72, fontWeight: '700', marginTop: 4 },
    drawerType: { color: theme.mute, fontFamily: FONT, fontSize: 13, marginBottom: 22 },
    drawerPrice: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 24 },
    drawerPriceNumber: { color: theme.accent, fontFamily: TITLE, fontSize: 30, fontWeight: '700' },
    drawerPriceUnit: { color: theme.mute, fontFamily: FONT, fontSize: 12, marginLeft: 7 },
    stepper: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: theme.bgElevated, borderWidth: 1, borderColor: theme.line, borderRadius: 13, padding: 5 },
    stepButton: { width: 42, height: 42, borderRadius: 10, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.line, alignItems: 'center', justifyContent: 'center' },
    stepButtonText: { color: theme.text, fontFamily: FONT, fontSize: 21, fontWeight: '700' },
    stepValue: { color: theme.text, fontFamily: FONT, fontSize: 13.5, fontWeight: '700' },
    totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', borderTopWidth: 1, borderTopColor: theme.line, paddingTop: 15, marginVertical: 17 },
    totalValue: { color: theme.text, fontFamily: TITLE, fontSize: 26, fontWeight: '700' },
    drawerNotice: { backgroundColor: theme.bgElevated, borderRadius: 13, padding: 14, marginTop: 7 },
    drawerNoticeTitle: { color: theme.text, fontFamily: FONT, fontSize: 13, fontWeight: '700' },
    loading: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16, backgroundColor: theme.bg },
    loadingLine: { height: 14, borderRadius: 8, backgroundColor: theme.line },
  });
}
