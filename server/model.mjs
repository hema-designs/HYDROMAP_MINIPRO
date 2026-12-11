// Demo training examples use synthetic labels. The two inputs are hourly
// rainfall and the prototype's assumed susceptibility for each hotspot.
const sigmoid = (value) => 1 / (1 + Math.exp(-value));
const features = (rainfall, susceptibility) => [1, rainfall / 80, susceptibility / 100];

const examples = [];
let seed = 123;
for (let rain = 0; rain <= 80; rain += 5) {
  for (let base = 0; base <= 100; base += 5) {
    for (let replicate = 0; replicate < 8; replicate++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = (seed / 2 ** 32 - 0.5) * 32;
      examples.push({
        inputs: features(rain, base),
        flooded: Number(rain * 0.8 + base * 0.65 + noise >= 72),
      });
    }
  }
}

const weights = [0, 0, 0];
const estimate = (inputs) =>
  sigmoid(inputs.reduce((sum, value, index) => sum + value * weights[index], 0));

for (let epoch = 0; epoch < 1800; epoch++) {
  const gradient = [0, 0, 0];
  for (const { inputs, flooded } of examples) {
    const error = estimate(inputs) - flooded;
    inputs.forEach((value, index) => {
      gradient[index] += error * value;
    });
  }
  weights.forEach((weight, index) => {
    weights[index] = weight - (1.2 * gradient[index]) / examples.length;
  });
}

export function predictExposure(rainfall, susceptibility) {
  return estimate(features(rainfall, susceptibility));
}
