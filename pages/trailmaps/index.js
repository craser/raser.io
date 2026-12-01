import StandardLayout from "@/components/templates/StandardLayout";
import TrailHeadMap from "@/components/maps/TrailHeadMap";
import MapPageLayout from "@/components/templates/MapPageLayout";
import PageTitle from "@/components/PageTitle";

export default function TrailMapsPage(props) {
    return (
        <>
            <PageTitle name="Trail Maps"/>
            <MapPageLayout>
                <TrailHeadMap />
            </MapPageLayout>
        </>
    );
}
