import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { fx, infliqFonts } from '../theme';

/* Comments bottom sheet — Figma 4:21004. Numbers are Figma px (430 × 932 frame). */

const A = {
  me: require('../assets/figma/comments/me.png'),
  like: require('../assets/figma/comments/like.svg'),
  heart: require('../assets/figma/comments/heart.svg'),
  smile: require('../assets/figma/comments/smile.svg'),
  laugh: require('../assets/figma/comments/laugh.svg'),
  angry: require('../assets/figma/comments/angry.svg'),
  handle: require('../assets/figma/comments/handle.svg'),
  fingerLove: require('../assets/figma/comments/finger-love.svg'),
  reply: require('../assets/figma/comments/reply.svg'),
  line: require('../assets/figma/comments/line.svg'),
  send: require('../assets/figma/comments/send.svg'),
};

const AVATARS = [
  require('../assets/figma/comments/avatar-1.png'),
  require('../assets/figma/comments/avatar-2.png'),
  require('../assets/figma/comments/avatar-3.png'),
  require('../assets/figma/comments/avatar-4.png'),
  require('../assets/figma/comments/avatar-5.png'),
  require('../assets/figma/comments/avatar-6.png'),
  require('../assets/figma/comments/avatar-7.png'),
  require('../assets/figma/comments/avatar-8.png'),
  require('../assets/figma/comments/avatar-9.png'),
  require('../assets/figma/comments/avatar-10.png'),
  require('../assets/figma/comments/avatar-11.png'),
  require('../assets/figma/comments/avatar-12.png'),
  require('../assets/figma/comments/avatar-13.png'),
  require('../assets/figma/comments/avatar-14.png'),
  require('../assets/figma/comments/avatar-15.png'),
];

type Comment = { id: string; avatar: number; name: string; time: string; text: string; replies: string; mine?: boolean };

const INITIAL: Comment[] = [
  ['CoolCat123', '1h 4', 'Nice post!', '789'],
  ['GamerGirl456', '1h', 'Great insights!', '890'],
  ['TechieTom', '1h', 'Interesting perspective!', '901'],
  ['NatureLover88', '1h', 'I love this!', '234'],
  ['FoodieFan99', '1h', 'So delicious!', '345'],
  ['TravelBug77', '1h', 'Amazing journey!', '456'],
  ['FitnessFreak22', '1h', 'Keep it up!', '567'],
  ['BookWorm101', '1h', 'Such a great read!', '678'],
  ['ArtisticSoul33', '2h', 'Beautiful artwork!', '789'],
  ['MusicLover44', '2h', 'Love this song!', '890'],
  ['MovieBuff88', '2h', 'What a plot twist!', '901'],
  ['Fashionista77', '2h', 'Love the style!', '234'],
  ['GadgetGuru99', '2h', 'Tech is amazing!', '345'],
  ['PetLover22', '2h', 'So cute!', '456'],
  ['ScienceNerd11', '2h', 'Fascinating topic!', '567'],
].map(([name, time, text, replies], i) => ({ id: `c${i}`, avatar: AVATARS[i], name, time, text, replies }));

/** Reaction buttons: 47px boxes at Figma y 767; icon rect inside each box. */
const REACTIONS = [
  { key: 'like', left: 11, icon: A.like, x: 12.92, y: 13.92, w: 20.17, h: 18.33 },
  { key: 'love', left: 102, icon: A.heart, x: 13, y: 15, w: 20, h: 18.35 },
  { key: 'smile', left: 193, icon: A.smile, x: 14, y: 15, w: 18, h: 18 },
  { key: 'laugh', left: 284, icon: A.laugh, x: 13, y: 14, w: 20, h: 20 },
  { key: 'angry', left: 375, icon: A.angry, x: 12, y: 13, w: 22, h: 22 },
];

const SHEET_TOP = 235;
const r = (y: number) => fx(y - SHEET_TOP); // Figma y → y inside the sheet

export default function CommentsScreen() {
  const router = useRouter();
  const [comments, setComments] = useState(INITIAL);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [reaction, setReaction] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setComments((c) => [{ id: `m${Date.now()}`, avatar: A.me, name: 'You', time: 'now', text, replies: '0', mine: true }, ...c]);
    setDraft('');
  };

  return (
    <View style={styles.backdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => router.back()} accessibilityLabel="Close comments" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.sheetWrap}>
        <View style={styles.sheet}>
          <Pressable onPress={() => router.back()} hitSlop={16} style={{ position: 'absolute', left: fx(182), top: r(252) }}>
            <Image source={A.handle} style={{ width: fx(66), height: fx(4) }} />
          </Pressable>

          {/* Comments Scroll: x23 y280, 385 × 476 */}
          <ScrollView
            style={{ position: 'absolute', left: fx(23), top: r(280), width: fx(385), height: fx(476) }}
            showsVerticalScrollIndicator={false}
          >
            {comments.map((c) => {
              const on = !!liked[c.id];
              return (
                <View key={c.id} style={{ height: fx(68) }}>
                  <Image source={c.avatar} style={styles.avatar} contentFit="cover" />
                  <Text style={[styles.name, { left: fx(71), top: fx(10) }]} numberOfLines={1}>{c.name}</Text>
                  <Text style={[styles.body, { left: fx(185), top: fx(10) }]}>{c.time}</Text>
                  <Text style={[styles.body, { left: fx(71), top: fx(28), width: fx(200) }]} numberOfLines={1}>{c.text}</Text>

                  <Pressable
                    onPress={() => setLiked((l) => ({ ...l, [c.id]: !l[c.id] }))}
                    hitSlop={8}
                    style={{ position: 'absolute', left: fx(274), top: fx(8), width: fx(26), height: fx(26) }}
                  >
                    <Image
                      source={A.fingerLove}
                      style={{ position: 'absolute', left: fx(5.17), top: fx(2.55), width: fx(16.35), height: fx(23.25), opacity: on ? 0.55 : 1 }}
                    />
                  </Pressable>
                  <Text style={[styles.count, { left: fx(273), top: fx(36) }]}>{on ? '3.2 K' : c.mine ? '0' : '3.1 K'}</Text>

                  <Pressable
                    onPress={() => setDraft(`@${c.name} `)}
                    hitSlop={8}
                    style={{ position: 'absolute', left: fx(341), top: fx(8) }}
                  >
                    <Image source={A.reply} style={{ width: fx(28), height: fx(28) }} />
                  </Pressable>
                  <Text style={[styles.count, { left: fx(345), top: fx(36) }]}>{c.replies}</Text>
                </View>
              );
            })}
          </ScrollView>

          <Image source={A.line} style={[styles.line, { top: r(763) }]} />

          {REACTIONS.map((x) => (
            <Pressable
              key={x.key}
              onPress={() => setReaction((cur) => (cur === x.key ? null : x.key))}
              style={[
                styles.reaction,
                { left: fx(x.left), top: r(767) },
                reaction === x.key && { backgroundColor: 'rgba(95,3,255,0.1)' },
              ]}
              accessibilityLabel={`React ${x.key}`}
            >
              <Image source={x.icon} style={{ position: 'absolute', left: fx(x.x), top: fx(x.y), width: fx(x.w), height: fx(x.h) }} />
            </Pressable>
          ))}

          <Image source={A.line} style={[styles.line, { top: r(823) }]} />

          <Image source={A.me} style={[styles.avatar, { left: fx(23), top: r(840) }]} />
          <TextInput
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={send}
            placeholder="Type Comment"
            placeholderTextColor="#000000"
            returnKeyType="send"
            style={[styles.input, { top: r(847) }]}
          />
          <Pressable onPress={send} style={[styles.send, { top: r(837) }]} accessibilityLabel="Send comment">
            <Image source={A.send} style={{ width: fx(24), height: fx(24) }} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheetWrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheet: {
    height: fx(932 - SHEET_TOP),
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: fx(39),
    borderTopRightRadius: fx(39),
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: fx(20),
    shadowOffset: { width: 0, height: fx(-38) },
    elevation: 16,
  },
  avatar: { position: 'absolute', left: 0, top: 0, width: fx(55), height: fx(55), borderRadius: fx(27.5) },
  name: { position: 'absolute', fontFamily: infliqFonts.bold, fontSize: fx(14), color: '#000000', maxWidth: fx(112) },
  body: { position: 'absolute', fontFamily: infliqFonts.regular, fontSize: fx(14), color: '#000000' },
  count: { position: 'absolute', width: fx(29), fontFamily: infliqFonts.bold, fontSize: fx(12), color: '#000000' },
  line: { position: 'absolute', left: 0, width: fx(430), height: 1 },
  reaction: { position: 'absolute', width: fx(47), height: fx(47), borderRadius: fx(23.5) },
  input: {
    position: 'absolute',
    left: fx(106),
    width: fx(240),
    height: fx(36),
    padding: 0,
    fontFamily: infliqFonts.regular,
    fontSize: fx(14),
    color: '#000000',
  },
  send: {
    position: 'absolute',
    left: fx(357),
    width: fx(52),
    height: fx(55),
    borderRadius: fx(10),
    backgroundColor: '#5F03FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
