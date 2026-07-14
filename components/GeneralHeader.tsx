import { Divider, Text } from "@ui-kitten/components";
import React from "react";
import { View } from "react-native";

export default function GeneralHeader({
  vehicle,
  title,
}: {
  vehicle: any;
  title: string;
}) {
  return (
    <>
      <View style={{ alignItems: "center", marginTop: 35 }}>
        <Text category="h4" style={{ marginTop: 0, marginLeft: 0 }}>
          {title}
        </Text>
        <Text
          category="s3"
          appearance="hint"
          style={{ marginTop: 0, marginLeft: 0, marginBottom: 5 }}
        >
          {vehicle ? `${vehicle.year} ${vehicle.make} ${vehicle.model}` : ""}
        </Text>
      </View>
      <Divider />
      
    </>
  );
}
