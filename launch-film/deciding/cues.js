// Where each spoken line sits in the film (seconds), and when each word is said inside its recording.
var CUES = { T: 8.8, at: [0.15, 2.1, 3.65, 7.6], takes: {
  tyler: [[0.15, 0.2, 0.6, 0.8, 1.04, 1.2, 1.72], [1.8, 2.16, 2.44, 3.15], [3.36, 3.76, 4, 4.24, 4.48, 4.8, 4.96, 5.56], [5.64, 6.48]],
  asher: [[0.08, 0.24, 0.68, 0.88, 1.2, 1.36, 1.95], [2.04, 2.48, 2.72, 3.5], [3.75, 4.24, 4.44, 4.64, 5, 5.2, 5.44, 6.1], [6.25, 6.88]],
  bunty: [[0.08, 0.24, 0.64, 0.96, 1.24, 1.36, 1.92], [1.97, 2.44, 2.72, 3.45], [3.67, 4.16, 4.32, 4.64, 4.88, 5.2, 5.36, 6.0], [6.24, 7.04]] } };  // last number of each line: where it ends
if (typeof module !== 'undefined') module.exports = CUES;
