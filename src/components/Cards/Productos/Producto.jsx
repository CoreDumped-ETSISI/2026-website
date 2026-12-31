import { Card, Title, Text } from "@mantine/core";
import { SkeletonImage } from "../../../common/Loading/Loading";
import Dialog from "../../overlays/Dialog";

function Producto({ imageSrc, title, description, quantity, onClick, onClose, selectedProductImage }) {
    const isOpen = selectedProductImage === imageSrc;

    return (
        <>
            <Dialog open={isOpen} onClose={onClose}>
                {isOpen && (
                    <SkeletonImage
                        src={imageSrc}
                        alt={title}
                        height={500}
                        fit="cover"
                        style={{ minWidth: "min(80vw, 600px)" }}
                    />
                )}
            </Dialog>
            <Card withBorder radius="md" padding="md">
                <Card.Section>
                    <SkeletonImage
                        src={imageSrc}
                        alt={title}
                        height={200}
                        fit="cover"
                        loading="lazy"
                        onClick={onClick}
                        style={{ cursor: "pointer" }}
                    />
                </Card.Section>

                <Title order={3} mt="md">{title}</Title>
                <Text size="sm" c="dimmed" mt="xs" lineClamp={3}>
                    {description}
                </Text>
                <Text size="sm" fw={500} mt="xs">Cantidad: {quantity}</Text>
            </Card>
        </>
    );
}

export default Producto;
