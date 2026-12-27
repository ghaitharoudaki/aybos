/** A low double tone for a scan that failed, so the cashier notices without looking up. */
export function beepForError() {
  // Not every device can play sound. The message on screen is always there as well.
  if (!('AudioContext' in window)) return
  const audio = new AudioContext()
  for (const startsAt of [0, 0.16]) {
    const tone = audio.createOscillator()
    tone.type = 'square'
    tone.frequency.value = 240
    tone.connect(audio.destination)
    tone.start(audio.currentTime + startsAt)
    tone.stop(audio.currentTime + startsAt + 0.1)
  }
  setTimeout(() => void audio.close(), 500)
}
