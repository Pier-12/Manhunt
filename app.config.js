module.exports = ({ config }) => ({
  ...config,
  plugins: [
    ...config.plugins,
    [
      "react-native-maps",
      { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY },
    ],
    [
      "expo-build-properties",
      {
        android: {
          extraProguardRules:
            "-keep class * extends androidx.room.RoomDatabase { <init>(); }\n" +
            "-keep class * extends androidx.work.InputMerger { <init>(); }",
        },
      },
    ],
  ],
});
