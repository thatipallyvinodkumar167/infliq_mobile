import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Modal, Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { C, Group, InfoCard, Intro, PrimaryButton, Row, SearchBox, SectionDivider, SettingsPage, settingsIcons } from '../../components/ui/SettingsKit';
import { LoadError } from '../../components/ui/LoadError';
import { contentV2Api, supportV2Api } from '../../services/infliqApi';
import { getCachedSettingsBundle, loadSettingsBundle } from '../../services/content/settingsContentCache';
import { fx, infliqFonts } from '../../theme';

const I = {
  shield: require('../../assets/figma/settings/shield.svg'),
  flag: require('../../assets/figma/settings/flag.svg'),
  users: require('../../assets/figma/settings/users.svg'),
  message: require('../../assets/figma/settings/message-circle.svg'),
  headphones: require('../../assets/figma/settings/headphones.svg'),
};

export default function Help() {
  const router = useRouter();
  const cached = getCachedSettingsBundle();
  const [query, setQuery] = useState('');
  const [topics, setTopics] = useState<Array<{ id: string; slug: string; title: string; description?: string; content?: string }>>(
    cached?.helpTopics ?? [],
  );
  const [tickets, setTickets] = useState<Array<{ id: string; subject: string; status: string; updatedAt?: string }>>([]);
  const [supportEmail, setSupportEmail] = useState(cached?.about?.supportEmail || 'support@infliq.app');
  const [loading, setLoading] = useState(!(cached?.helpTopics?.length));
  const [topicsError, setTopicsError] = useState<unknown>(null);
  const [ticketsError, setTicketsError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('general');
  const [submitting, setSubmitting] = useState(false);

  const loadTickets = useCallback(async () => {
    try {
      const ticketsRes: any = await supportV2Api.listTickets();
      const tkList = Array.isArray(ticketsRes?.tickets) ? ticketsRes.tickets : Array.isArray(ticketsRes) ? ticketsRes : [];
      setTickets(tkList);
      setTicketsError(null);
    } catch (error: unknown) {
      setTicketsError(error);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const trimmed = query.trim();
    if (!trimmed && cached?.helpTopics?.length) {
      setTopics(cached.helpTopics);
      setLoading(false);
    } else if (!topics.length) {
      setLoading(true);
    }
    setTopicsError(null);
    setTicketsError(null);
    const topicsFailed = (error: unknown) => {
      if (active) setTopicsError(error);
      return null;
    };
    Promise.all([
      trimmed
        ? contentV2Api.getHelpTopics(trimmed).catch(topicsFailed)
        : loadSettingsBundle().then((b) => (b?.helpTopics?.length ? { topics: b.helpTopics, about: b.about } : contentV2Api.getHelpTopics().catch(topicsFailed))),
      supportV2Api.listTickets().catch((error: unknown) => {
        if (active) setTicketsError(error);
        return null;
      }),
    ])
      .then(([topicsRes, ticketsRes]: [any, any]) => {
        if (!active) return;
        const tList = Array.isArray(topicsRes?.topics) ? topicsRes.topics : Array.isArray(topicsRes) ? topicsRes : [];
        if (tList.length > 0 || trimmed) setTopics(tList);
        const tkList = Array.isArray(ticketsRes?.tickets) ? ticketsRes.tickets : Array.isArray(ticketsRes) ? ticketsRes : [];
        setTickets(tkList);
        if (topicsRes?.about?.supportEmail) setSupportEmail(topicsRes.about.supportEmail);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query, loadTickets, reloadKey]);

  const openTicket = async (id: string, fallbackSubject: string, fallbackStatus: string) => {
    try {
      const res: any = await supportV2Api.getTicket(id);
      const tk = res?.ticket || res || {};
      const lines = [
        `Status: ${tk.status || fallbackStatus}`,
        tk.description ? `\n${tk.description}` : '',
        tk.adminReply ? `\nSupport Reply:\n${tk.adminReply}` : '',
      ].filter(Boolean);
      Alert.alert(tk.subject || fallbackSubject, lines.join('\n'));
    } catch {
      Alert.alert(fallbackSubject, `Status: ${fallbackStatus}`);
    }
  };

  const handleSubmitTicket = async () => {
    const s = subject.trim();
    const d = description.trim();
    if (s.length < 3 || d.length < 5) {
      Alert.alert('Validation Error', 'Please enter a subject and description.');
      return;
    }
    setSubmitting(true);
    try {
      await supportV2Api.createTicket({ subject: s, description: d, category });
      setTicketModalOpen(false);
      setSubject('');
      setDescription('');
      await loadTickets();
      Alert.alert('Ticket Submitted', 'Your support request has been created.');
    } catch (err: any) {
      Alert.alert('Submit Failed', err?.message || 'Unable to submit support ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  const openTopic = async (slug: string, fallbackTitle: string, fallbackContent?: string) => {
    try {
      const res: any = await contentV2Api.getHelpTopic(slug);
      const t = res?.topic || res || {};
      Alert.alert(t.title || fallbackTitle, t.content || t.description || fallbackContent || 'Details available in Help Center.');
    } catch {
      Alert.alert(fallbackTitle, fallbackContent || 'Details available in Help Center.');
    }
  };

  return (
    <SettingsPage title="Help" section="Other" note="Support is available Monday–Friday, 9 AM–6 PM.">
      <Intro heading="We're here for you" text="Get help with your account, report an issue or check in on a request." />
      <SearchBox
        placeholder="Search the help center"
        value={query}
        onChangeText={setQuery}
        returnKeyType="search"
        onSubmitEditing={() => router.push('/settings/faq' as never)}
      />
      <Group heading="How can we help?">
        <Row
          icon={I.shield}
          label="Child safety & CSAE reporting"
          detail="Report child safety concerns or view standards"
          chevron
          onPress={() => router.push('/settings/child-safety' as never)}
        />
        {loading && topics.length === 0 ? (
          <View style={{ paddingVertical: fx(16), alignItems: 'center' }}>
            <ActivityIndicator size="small" color="#7D3CF8" />
          </View>
        ) : topics.length > 0 ? (
          topics.map((topic, idx) => (
            <Row
              key={topic.id || topic.slug}
              icon={idx === 0 ? settingsIcons.keyRound : idx === 1 ? I.shield : idx === 2 ? I.flag : I.users}
              label={topic.title}
              detail={topic.description}
              chevron
              onPress={() => openTopic(topic.slug, topic.title, topic.content)}
            />
          ))
        ) : topicsError ? (
          <LoadError compact error={topicsError} onRetry={() => setReloadKey((k) => k + 1)} />
        ) : (
          <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(13), color: C.secondary, paddingVertical: fx(8) }}>
            No help topics found.
          </Text>
        )}
      </Group>
      <SectionDivider />
      <Group heading="Your support requests">
        {tickets.length > 0 ? (
          tickets.slice(0, 5).map((tk) => (
            <Row
              key={tk.id}
              icon={I.message}
              label={tk.subject}
              detail={tk.updatedAt ? `Updated ${new Date(tk.updatedAt).toLocaleDateString()}` : undefined}
              value={tk.status}
              chevron
              onPress={() => openTicket(tk.id, tk.subject, tk.status)}
            />
          ))
        ) : ticketsError ? (
          <LoadError compact error={ticketsError} onRetry={() => setReloadKey((k) => k + 1)} />
        ) : (
          <Row icon={I.message} label="No active support requests" detail="Contact support if you need help" />
        )}
      </Group>
      <InfoCard icon={I.headphones} title="Need a hand?" text="Send our team a message. We usually reply within 24 hours." />
      <PrimaryButton label="Submit Support Ticket" onPress={() => setTicketModalOpen(true)} />
      <Row
        icon={I.message}
        label="Email Support"
        detail={supportEmail}
        chevron
        onPress={() => Linking.openURL(`mailto:${supportEmail}`)}
      />

      <Modal visible={ticketModalOpen} transparent animationType="slide" onRequestClose={() => setTicketModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Support Ticket</Text>
              <Pressable onPress={() => setTicketModalOpen(false)}>
                <X size={20} color="#667085" />
              </Pressable>
            </View>
            <View style={styles.catRow}>
              {(['general', 'account', 'bug', 'billing'] as const).map((cat) => (
                <Pressable
                  key={cat}
                  onPress={() => setCategory(cat)}
                  style={[styles.catChip, category === cat && styles.catChipActive]}
                >
                  <Text style={[styles.catText, category === cat && styles.catTextActive]}>{cat}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              value={subject}
              onChangeText={setSubject}
              placeholder="Subject"
              placeholderTextColor="#667085"
              style={styles.input}
            />
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Describe your issue..."
              placeholderTextColor="#667085"
              multiline
              style={[styles.input, { height: fx(96), textAlignVertical: 'top' }]}
            />
            <TouchableOpacity
              onPress={submitting ? undefined : handleSubmitTicket}
              style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
            >
              <Text style={styles.submitText}>{submitting ? 'Submitting...' : 'Submit Ticket'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: fx(20), borderTopRightRadius: fx(20), padding: fx(20), gap: fx(12) },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontFamily: infliqFonts.bold, fontSize: fx(17), color: '#101828' },
  catRow: { flexDirection: 'row', gap: fx(8), flexWrap: 'wrap' },
  catChip: { paddingHorizontal: fx(12), paddingVertical: fx(6), borderRadius: fx(16), backgroundColor: '#F2F4F7' },
  catChipActive: { backgroundColor: '#7D3CF8' },
  catText: { fontFamily: infliqFonts.semiBold, fontSize: fx(12), color: '#344054', textTransform: 'capitalize' },
  catTextActive: { color: '#FFFFFF' },
  input: {
    borderWidth: 1,
    borderColor: '#D0D5DD',
    borderRadius: fx(12),
    paddingHorizontal: fx(14),
    paddingVertical: fx(10),
    fontFamily: infliqFonts.regular,
    fontSize: fx(14),
    color: '#101828',
  },
  submitBtn: { backgroundColor: '#7D3CF8', borderRadius: fx(12), paddingVertical: fx(13), alignItems: 'center' },
  submitText: { fontFamily: infliqFonts.semiBold, fontSize: fx(15), color: '#FFFFFF' },
});
